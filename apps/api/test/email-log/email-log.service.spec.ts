import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";

import { EmailLogService } from "../../src/email-log/email-log.service";
import { LoggedEmail } from "../../src/email-log/entities/logged-email.entity";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const EMAIL = {
	contactId: "aa11bb22-cc33-4d44-8e55-ff6677889900",
	periodId: "7a1d5c2e-0b3f-4e8a-9c64-1f2d3e4a5b6c",
	recipient: "prici@example.com",
	copies: ["ana@example.com"],
	fingerprint: "abc"
};

describe("EmailLogService", () => {
	let service: EmailLogService;
	const transactionManager = { findOne: jest.fn(), insert: jest.fn() };
	const manager = {
		transaction: jest.fn(
			(work: (own: typeof transactionManager) => Promise<unknown>) =>
				work(transactionManager)
		),
		findOne: jest.fn()
	};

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

	it("holds the user before writing, in the locking order", async () => {
		await service.record(USER_ID, EMAIL);

		expect(transactionManager.findOne).toHaveBeenCalledWith("User", {
			where: { id: USER_ID },
			withDeleted: true,
			lock: { mode: "for_key_share" }
		});
		expect(transactionManager.insert).toHaveBeenCalledWith(
			LoggedEmail,
			EMAIL
		);
		expect(
			transactionManager.findOne.mock.invocationCallOrder[0]
		).toBeLessThan(transactionManager.insert.mock.invocationCallOrder[0]);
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
