import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";

import { SummaryChangedError } from "../../src/contact-summaries/contact-summaries.errors";
import { ContactSummariesService } from "../../src/contact-summaries/contact-summaries.service";
import { fingerprintSummary } from "../../src/contact-summaries/helpers/fingerprint-summary.helper";
import { SummaryHistoryService } from "../../src/contact-summaries/summary-history.service";
import { ContactsService } from "../../src/contacts/contacts.service";
import { EmailLogService } from "../../src/email-log/email-log.service";
import { PeriodsService } from "../../src/periods/periods.service";
import { SummaryPaymentsService } from "../../src/summary-versions/summary-payments.service";
import { SummaryVersionsService } from "../../src/summary-versions/summary-versions.service";
import { SUMMARY } from "../helpers/contact-summary.helper";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const PERIOD_ID = "7a1d5c2e-0b3f-4e8a-9c64-1f2d3e4a5b6c";
const TO = "prici@example.com";
const MONTH = { year: 2026, month: 12 };
const TARGET = { ...MONTH, contactId: SUMMARY.contact.id };
const CONTACT_IN_PERIOD = {
	periodId: PERIOD_ID,
	contactId: SUMMARY.contact.id
};
const MONTH_SUMMARY = { ...SUMMARY, periodId: PERIOD_ID, closedAt: null };
const REVISION = fingerprintSummary(SUMMARY);
const VERSION = { id: "version-1", number: 1, total: SUMMARY.total };

describe("SummaryHistoryService", () => {
	let service: SummaryHistoryService;
	const manager = { id: "transaction-manager" };
	const dataSource = {
		transaction: jest.fn(
			(work: (own: typeof manager) => Promise<unknown>) => work(manager)
		)
	};
	const periodsService = { findOne: jest.fn(), findOneForShare: jest.fn() };
	const contactsService = { lockForHistory: jest.fn() };
	const emailLogService = { record: jest.fn() };
	const summaryVersionsService = {
		save: jest.fn(),
		findByFingerprint: jest.fn()
	};
	const summaryPaymentsService = { pay: jest.fn() };
	const contactSummariesService = { findOne: jest.fn() };

	beforeEach(async () => {
		jest.clearAllMocks();
		periodsService.findOneForShare.mockResolvedValue({ id: PERIOD_ID });
		summaryVersionsService.save.mockResolvedValue(VERSION);
		contactSummariesService.findOne.mockResolvedValue(MONTH_SUMMARY);
		const moduleRef = await Test.createTestingModule({
			providers: [
				SummaryHistoryService,
				{ provide: DataSource, useValue: dataSource },
				{ provide: PeriodsService, useValue: periodsService },
				{ provide: ContactsService, useValue: contactsService },
				{ provide: EmailLogService, useValue: emailLogService },
				{
					provide: SummaryVersionsService,
					useValue: summaryVersionsService
				},
				{
					provide: SummaryPaymentsService,
					useValue: summaryPaymentsService
				},
				{
					provide: ContactSummariesService,
					useValue: contactSummariesService
				}
			]
		}).compile();

		service = moduleRef.get(SummaryHistoryService);
	});

	describe("recordEmail", () => {
		it("saves the version and the email together, without reading the summary again", async () => {
			await service.recordEmail(
				USER_ID,
				MONTH,
				{ to: TO, summary: MONTH_SUMMARY },
				[]
			);

			expect(dataSource.transaction).toHaveBeenCalledTimes(1);
			expect(summaryVersionsService.save).toHaveBeenCalledWith(
				manager,
				CONTACT_IN_PERIOD,
				expect.objectContaining({
					fingerprint: REVISION,
					total: SUMMARY.total
				})
			);
			expect(emailLogService.record).toHaveBeenCalledWith(manager, {
				...CONTACT_IN_PERIOD,
				versionId: VERSION.id,
				recipient: TO,
				copies: [],
				fingerprint: REVISION
			});
			expect(contactSummariesService.findOne).not.toHaveBeenCalled();
		});

		it("locks the contact before the month, in the locking order", async () => {
			await service.recordEmail(
				USER_ID,
				MONTH,
				{ to: TO, summary: MONTH_SUMMARY },
				[]
			);

			expect(
				contactsService.lockForHistory.mock.invocationCallOrder[0]
			).toBeLessThan(
				periodsService.findOneForShare.mock.invocationCallOrder[0]
			);
		});

		it("only logs a failure, because the email cannot be undone", async () => {
			const logged = jest
				.spyOn(Logger.prototype, "error")
				.mockImplementation();
			const failure = new Error("gone");
			emailLogService.record.mockRejectedValueOnce(failure);

			await expect(
				service.recordEmail(
					USER_ID,
					MONTH,
					{ to: TO, summary: MONTH_SUMMARY },
					[]
				)
			).resolves.toBeUndefined();

			expect(logged).toHaveBeenCalledWith(
				expect.stringContaining("could not be recorded"),
				failure
			);
			logged.mockRestore();
		});
	});

	it("does not save a summary read from a month that was deleted and created again", async () => {
		periodsService.findOneForShare.mockResolvedValue({ id: "another" });

		await expect(
			service.saveVersion(USER_ID, TARGET, REVISION)
		).rejects.toBeInstanceOf(SummaryChangedError);
		expect(summaryVersionsService.save).not.toHaveBeenCalled();
	});

	it("pays the saved version of the revision without saving the current one", async () => {
		const paidAt = new Date("2026-12-28T15:00:00.000Z");
		summaryVersionsService.findByFingerprint.mockResolvedValue(VERSION);
		summaryPaymentsService.pay.mockResolvedValue({
			id: "payment-1",
			createdAt: paidAt,
			amount: 10
		});

		await expect(service.pay(USER_ID, TARGET, "older")).resolves.toEqual({
			id: "payment-1",
			paidAt,
			amount: 10,
			versionNumber: 1
		});
		expect(summaryVersionsService.save).not.toHaveBeenCalled();
	});
});
