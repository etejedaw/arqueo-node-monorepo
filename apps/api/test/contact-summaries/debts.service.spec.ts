import { Test } from "@nestjs/testing";

import { DebtNotFoundError } from "../../src/contact-summaries/contact-summaries.errors";
import { ContactSummariesService } from "../../src/contact-summaries/contact-summaries.service";
import { DebtsService } from "../../src/contact-summaries/debts.service";
import { ContactSharingService } from "../../src/contacts/contact-sharing.service";
import { PeriodsService } from "../../src/periods/periods.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const CONTACT = {
	id: "camila",
	name: "La Cami",
	email: "camila@arqueo.test",
	deletedAt: null,
	ownerUserId: "esteban",
	ownerUser: { id: "esteban", name: "Esteban" }
};
const NOVEMBER = { id: "p-11", year: 2026, month: 11, closedAt: null };
const DECEMBER = { id: "p-12", year: 2026, month: 12, closedAt: null };
const JANUARY = { id: "p-01", year: 2027, month: 1, closedAt: null };

describe("DebtsService", () => {
	let service: DebtsService;
	const contactSharingService = { findAllSharedWith: jest.fn() };
	const periodsService = { findAll: jest.fn() };
	const contactSummariesService = { findAllOfContact: jest.fn() };

	beforeEach(async () => {
		jest.clearAllMocks();
		jest.useFakeTimers({ now: new Date("2027-01-01T02:00:00.000Z") });
		contactSharingService.findAllSharedWith.mockResolvedValue([CONTACT]);
		periodsService.findAll.mockResolvedValue([NOVEMBER, DECEMBER, JANUARY]);
		contactSummariesService.findAllOfContact.mockImplementation(
			(_contact: unknown, periods: (typeof DECEMBER)[]) =>
				Promise.resolve(
					periods.map(({ year, month }) => ({
						year,
						month,
						total: month
					}))
				)
		);
		const moduleRef = await Test.createTestingModule({
			providers: [
				DebtsService,
				{
					provide: ContactSharingService,
					useValue: contactSharingService
				},
				{ provide: PeriodsService, useValue: periodsService },
				{
					provide: ContactSummariesService,
					useValue: contactSummariesService
				}
			]
		}).compile();

		service = moduleRef.get(DebtsService);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it("names each creditor by their account and not by the contact", async () => {
		await expect(service.findCreditors(USER_ID)).resolves.toEqual([
			{ id: CONTACT.id, name: "Esteban" }
		]);
	});

	it("reads the months of the owner up to the current one in Santiago", async () => {
		await expect(service.findMonths(USER_ID, CONTACT.id)).resolves.toEqual({
			id: CONTACT.id,
			name: "Esteban",
			months: [
				{ year: 2026, month: 11, total: 11 },
				{ year: 2026, month: 12, total: 12 }
			]
		});
		expect(periodsService.findAll).toHaveBeenCalledWith("esteban");
		expect(contactSummariesService.findAllOfContact).toHaveBeenCalledWith(
			CONTACT,
			[NOVEMBER, DECEMBER]
		);
	});

	it("reads only the month asked for", async () => {
		await expect(
			service.findOne(USER_ID, CONTACT.id, 2026, 12)
		).resolves.toEqual({
			year: 2026,
			month: 12,
			total: 12,
			creditor: { id: CONTACT.id, name: "Esteban" }
		});
		expect(contactSummariesService.findAllOfContact).toHaveBeenCalledWith(
			CONTACT,
			[DECEMBER]
		);
	});

	it("does not tell a future month from one that does not exist", async () => {
		for (const [year, month] of [
			[2027, 1],
			[2026, 10],
			[2026, 13]
		])
			await expect(
				service.findOne(USER_ID, CONTACT.id, year, month)
			).rejects.toThrow(DebtNotFoundError);
	});

	it("reads nothing of someone who did not share with the user", async () => {
		await expect(service.findMonths(USER_ID, "otro")).rejects.toThrow(
			DebtNotFoundError
		);
		await expect(
			service.findOne(USER_ID, "otro", 2026, 12)
		).rejects.toThrow(DebtNotFoundError);
		expect(periodsService.findAll).not.toHaveBeenCalled();
	});
});
