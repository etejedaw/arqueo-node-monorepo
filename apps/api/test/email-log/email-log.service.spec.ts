import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import type { EntityManager } from "typeorm";

import { EmailLogService } from "../../src/email-log/email-log.service";
import { LoggedEmail } from "../../src/email-log/entities/logged-email.entity";

const EMAIL = {
	contactId: "aa11bb22-cc33-4d44-8e55-ff6677889900",
	periodId: "7a1d5c2e-0b3f-4e8a-9c64-1f2d3e4a5b6c",
	recipient: "prici@example.com",
	versionId: "5b0f7c1d-2e3a-4b4c-8d5e-6f7081920a1b",
	copies: ["ana@example.com"],
	fingerprint: "abc"
};

describe("EmailLogService", () => {
	let service: EmailLogService;
	const manager = { findOne: jest.fn(), find: jest.fn() };

	beforeEach(async () => {
		jest.clearAllMocks();
		const moduleRef = await Test.createTestingModule({
			providers: [
				EmailLogService,
				{
					provide: getRepositoryToken(LoggedEmail),
					useValue: { manager }
				}
			]
		}).compile();
		service = moduleRef.get(EmailLogService);
	});

	it("writes the email in the transaction it receives", async () => {
		const insert = jest.fn();

		await service.record({ insert } as unknown as EntityManager, EMAIL);

		expect(insert).toHaveBeenCalledWith(LoggedEmail, EMAIL);
	});

	it("reads every email of the contact in the month, latest first", async () => {
		manager.find.mockResolvedValueOnce([EMAIL]);

		await expect(
			service.findAll(EMAIL.periodId, EMAIL.contactId)
		).resolves.toEqual([EMAIL]);
		expect(manager.find).toHaveBeenCalledWith(LoggedEmail, {
			where: { periodId: EMAIL.periodId, contactId: EMAIL.contactId },
			order: { createdAt: "DESC", id: "DESC" }
		});
	});

	it("reads the latest email of the contact in the month", async () => {
		manager.findOne.mockResolvedValueOnce(EMAIL);

		await expect(
			service.findLatest(EMAIL.periodId, EMAIL.contactId)
		).resolves.toBe(EMAIL);
		expect(manager.findOne).toHaveBeenCalledWith(LoggedEmail, {
			where: { periodId: EMAIL.periodId, contactId: EMAIL.contactId },
			order: { createdAt: "DESC", id: "DESC" }
		});
	});
});
