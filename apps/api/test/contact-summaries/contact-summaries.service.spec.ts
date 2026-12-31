import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";

import { AdjustmentsService } from "../../src/adjustments/adjustments.service";
import { ContactWithoutEmailError } from "../../src/contact-summaries/contact-summaries.errors";
import { ContactSummariesService } from "../../src/contact-summaries/contact-summaries.service";
import { fingerprintSummary } from "../../src/contact-summaries/helpers/fingerprint-summary.helper";
import { ContactNotFoundError } from "../../src/contacts/contacts.errors";
import { ContactsService } from "../../src/contacts/contacts.service";
import { EmailLogService } from "../../src/email-log/email-log.service";
import { PeriodNotFoundError } from "../../src/periods/periods.errors";
import { PeriodsService } from "../../src/periods/periods.service";
import { SectionsService } from "../../src/sections/sections.service";
import { SummaryPaymentsService } from "../../src/summary-versions/summary-payments.service";
import { SummaryVersionsService } from "../../src/summary-versions/summary-versions.service";
import { TransactionsService } from "../../src/transactions/transactions.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const PERIOD = { id: "7a1d5c2e-0b3f-4e8a-9c64-1f2d3e4a5b6c" };
const ANA = { id: "ana", name: "Ana", deletedAt: null };
const JUAN = { id: "juan", name: "Juan", deletedAt: null };
const PRICI = { id: "prici", name: "Prici", deletedAt: null };
const SECTION = {
	id: "hogar",
	name: "Hogar",
	type: "expense",
	defaultContactId: PRICI.id
};
const ROW = {
	id: "arriendo",
	sectionId: SECTION.id,
	description: "Arriendo",
	amount: 1_000,
	myShare: 400,
	contactId: null,
	splitContactId: null,
	installment: null,
	items: []
};
const ADJUSTMENT = {
	id: "remanente",
	contactId: ANA.id,
	description: "Remanente",
	amount: 50,
	sortOrder: 0
};

describe("ContactSummariesService", () => {
	let service: ContactSummariesService;
	const manager = { id: "transaction-manager" };
	const dataSource = {
		transaction: jest.fn(
			(
				_isolation: string,
				work: (transactionManager: typeof manager) => Promise<unknown>
			) => work(manager)
		)
	};
	const periodsService = { findOne: jest.fn() };
	const contactsService = { findAll: jest.fn(), findOne: jest.fn() };
	const sectionsService = { findAllByPeriod: jest.fn() };
	const transactionsService = { findAllByPeriod: jest.fn() };
	const adjustmentsService = { findAllByPeriod: jest.fn() };
	const emailLogService = { findLatest: jest.fn() };
	const summaryVersionsService = { findById: jest.fn() };
	const summaryPaymentsService = { findStates: jest.fn() };
	const UNPAID = { status: "unpaid", paid: 0, pending: 600 };

	beforeEach(async () => {
		jest.clearAllMocks();
		periodsService.findOne.mockResolvedValue(PERIOD);
		contactsService.findAll.mockResolvedValue([ANA, JUAN, PRICI]);
		contactsService.findOne.mockResolvedValue(PRICI);
		sectionsService.findAllByPeriod.mockResolvedValue([SECTION]);
		transactionsService.findAllByPeriod.mockResolvedValue([ROW]);
		adjustmentsService.findAllByPeriod.mockResolvedValue([ADJUSTMENT]);
		summaryPaymentsService.findStates.mockResolvedValue([UNPAID, UNPAID]);
		const moduleRef = await Test.createTestingModule({
			providers: [
				ContactSummariesService,
				{ provide: DataSource, useValue: dataSource },
				{ provide: PeriodsService, useValue: periodsService },
				{ provide: ContactsService, useValue: contactsService },
				{ provide: SectionsService, useValue: sectionsService },
				{ provide: TransactionsService, useValue: transactionsService },
				{ provide: AdjustmentsService, useValue: adjustmentsService },
				{ provide: EmailLogService, useValue: emailLogService },
				{
					provide: SummaryVersionsService,
					useValue: summaryVersionsService
				},
				{
					provide: SummaryPaymentsService,
					useValue: summaryPaymentsService
				}
			]
		}).compile();

		service = moduleRef.get(ContactSummariesService);
	});

	function expectMonthReadInOneSnapshot(): void {
		expect(dataSource.transaction).toHaveBeenCalledTimes(1);
		expect(dataSource.transaction).toHaveBeenCalledWith(
			"REPEATABLE READ",
			expect.any(Function)
		);
		expect(periodsService.findOne).toHaveBeenCalledWith(
			USER_ID,
			2026,
			12,
			manager
		);
		for (const { findAllByPeriod } of [
			sectionsService,
			transactionsService,
			adjustmentsService
		])
			expect(findAllByPeriod).toHaveBeenCalledWith(PERIOD.id, manager);
	}

	describe("findAll", () => {
		it("answers in their order the contacts with lines, reading everything in one snapshot", async () => {
			const summaries = await service.findAll(USER_ID, 2026, 12);

			expect(
				summaries.map(({ contact, total }) => [contact.id, total])
			).toEqual([
				[ANA.id, 50],
				[PRICI.id, 600]
			]);
			expect(summaries.map(({ payment }) => payment)).toEqual([
				UNPAID,
				UNPAID
			]);
			expect(summaryPaymentsService.findStates).toHaveBeenCalledWith(
				manager,
				PERIOD.id,
				[
					{ contactId: ANA.id, total: 50 },
					{ contactId: PRICI.id, total: 600 }
				]
			);
			expect(contactsService.findAll).toHaveBeenCalledWith(
				USER_ID,
				"all",
				manager
			);
			expectMonthReadInOneSnapshot();
		});
	});

	describe("findOne", () => {
		it("summarizes the contact, reading everything in one snapshot", async () => {
			await expect(
				service.findOne(USER_ID, 2026, 12, PRICI.id)
			).resolves.toMatchObject({
				contact: PRICI,
				shared: { subtotal: 600 },
				total: 600
			});
			expect(contactsService.findOne).toHaveBeenCalledWith(
				USER_ID,
				PRICI.id,
				manager
			);
			expectMonthReadInOneSnapshot();
		});

		it("propagates ContactNotFoundError", async () => {
			contactsService.findOne.mockRejectedValue(
				new ContactNotFoundError(PRICI.id)
			);

			await expect(
				service.findOne(USER_ID, 2026, 12, PRICI.id)
			).rejects.toBeInstanceOf(ContactNotFoundError);
		});
	});

	describe("findOneWithLastEmail", () => {
		const SENT = {
			createdAt: new Date("2026-12-28T15:00:00.000Z"),
			recipient: "prici@example.com",
			copies: ["ana@example.com"]
		};

		it("tells the last email and whether the summary changed since, in one snapshot", async () => {
			const summary = await service.findOne(USER_ID, 2026, 12, PRICI.id);
			dataSource.transaction.mockClear();
			emailLogService.findLatest.mockResolvedValue({
				...SENT,
				versionId: "version-1",
				fingerprint: fingerprintSummary(summary)
			});
			summaryVersionsService.findById.mockResolvedValue({
				number: 1,
				total: 600,
				fingerprint: fingerprintSummary(summary)
			});

			const unchanged = await service.findOneWithLastEmail(
				USER_ID,
				2026,
				12,
				PRICI.id
			);

			expect(unchanged.lastEmail).toEqual({
				sentAt: SENT.createdAt,
				to: SENT.recipient,
				cc: SENT.copies,
				hasChanged: false,
				version: {
					number: 1,
					total: 600,
					revision: fingerprintSummary(summary)
				}
			});
			expect(unchanged).toMatchObject({
				payment: UNPAID,
				revision: fingerprintSummary(summary)
			});
			expect(summaryVersionsService.findById).toHaveBeenCalledWith(
				manager,
				"version-1"
			);
			expect(emailLogService.findLatest).toHaveBeenCalledWith(
				PERIOD.id,
				PRICI.id,
				manager
			);
			expectMonthReadInOneSnapshot();

			transactionsService.findAllByPeriod.mockResolvedValue([
				{ ...ROW, amount: 2_000 }
			]);
			const changed = await service.findOneWithLastEmail(
				USER_ID,
				2026,
				12,
				PRICI.id
			);
			expect(changed.lastEmail?.hasChanged).toBe(true);
		});

		it("answers no version for an email sent before versions existed", async () => {
			emailLogService.findLatest.mockResolvedValue({
				...SENT,
				versionId: null,
				fingerprint: "old"
			});

			const { lastEmail } = await service.findOneWithLastEmail(
				USER_ID,
				2026,
				12,
				PRICI.id
			);

			expect(lastEmail?.version).toBeNull();
			expect(summaryVersionsService.findById).not.toHaveBeenCalled();
		});

		it("answers null when it was never sent", async () => {
			emailLogService.findLatest.mockResolvedValue(null);

			await expect(
				service.findOneWithLastEmail(USER_ID, 2026, 12, PRICI.id)
			).resolves.toMatchObject({ total: 600, lastEmail: null });
		});
	});

	describe("findAllOfContact", () => {
		it("summarizes the months where the contact has lines, in one snapshot", async () => {
			const november = { id: "p-11", year: 2026, month: 11 };
			const december = { id: "p-12", year: 2026, month: 12 };
			transactionsService.findAllByPeriod.mockImplementation(
				(periodId: string) =>
					Promise.resolve(periodId === december.id ? [ROW] : [])
			);

			const summaries = await service.findAllOfContact(
				{ ...PRICI, email: null },
				[
					{ ...november, closedAt: null },
					{ ...december, closedAt: null }
				]
			);

			expect(
				summaries.map(({ year, month, total }) => [year, month, total])
			).toEqual([[2026, 12, 600]]);
			expect(dataSource.transaction).toHaveBeenCalledTimes(1);
			expect(sectionsService.findAllByPeriod).toHaveBeenCalledWith(
				november.id,
				manager
			);
		});
	});

	describe("findOneToSend", () => {
		it("answers the summary with the address of its contact", async () => {
			contactsService.findOne.mockResolvedValue({
				...PRICI,
				email: "prici@example.com"
			});

			await expect(
				service.findOneToSend(USER_ID, 2026, 12, PRICI.id)
			).resolves.toMatchObject({
				to: "prici@example.com",
				summary: { total: 600 }
			});
		});

		it("rejects a contact without an email", async () => {
			contactsService.findOne.mockResolvedValue({
				...PRICI,
				email: null
			});

			await expect(
				service.findOneToSend(USER_ID, 2026, 12, PRICI.id)
			).rejects.toBeInstanceOf(ContactWithoutEmailError);
		});
	});

	it("propagates PeriodNotFoundError without reading the month", async () => {
		periodsService.findOne.mockRejectedValue(
			new PeriodNotFoundError(2026, 12)
		);

		await expect(service.findAll(USER_ID, 2026, 12)).rejects.toBeInstanceOf(
			PeriodNotFoundError
		);
		expect(sectionsService.findAllByPeriod).not.toHaveBeenCalled();
	});
});
