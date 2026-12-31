import { Test } from "@nestjs/testing";

import { JwtAuthGuard } from "../../src/auth/guards/jwt-auth.guard";
import type { AuthUser } from "../../src/auth/interfaces/auth-user.interface";
import { RouteThrottlerGuard } from "../../src/common/throttling/route-throttler.guard";
import { ContactSummariesController } from "../../src/contact-summaries/contact-summaries.controller";
import { ContactSummariesService } from "../../src/contact-summaries/contact-summaries.service";
import { SummaryHistoryService } from "../../src/contact-summaries/summary-history.service";
import { MailSendError } from "../../src/mail/mail.errors";
import { MailService } from "../../src/mail/mail.service";
import { SUMMARY } from "../helpers/contact-summary.helper";

const CONTACT_ID = "aa11bb22-cc33-4d44-8e55-ff6677889900";
const USER: AuthUser = {
	id: "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11",
	name: "Ada",
	email: "ada@arqueo.local",
	isAdmin: false,
	role: "user"
};

describe("ContactSummariesController", () => {
	let controller: ContactSummariesController;
	const contactSummariesService = {
		findAll: jest.fn().mockResolvedValue([SUMMARY]),
		findOneWithLastEmail: jest.fn().mockResolvedValue(SUMMARY),
		findOneToSend: jest
			.fn()
			.mockResolvedValue({ to: "prici@example.com", summary: SUMMARY })
	};
	const summaryHistoryService = { recordEmail: jest.fn() };
	const mailService = { send: jest.fn() };

	beforeEach(async () => {
		jest.clearAllMocks();
		const moduleRef = await Test.createTestingModule({
			controllers: [ContactSummariesController],
			providers: [
				{
					provide: ContactSummariesService,
					useValue: contactSummariesService
				},
				{
					provide: SummaryHistoryService,
					useValue: summaryHistoryService
				},
				{ provide: MailService, useValue: mailService }
			]
		})
			.overrideGuard(JwtAuthGuard)
			.useValue({ canActivate: () => true })
			.overrideGuard(RouteThrottlerGuard)
			.useValue({ canActivate: () => true })
			.compile();

		controller = moduleRef.get(ContactSummariesController);
	});

	it("lists the summaries of the user's month", async () => {
		await expect(controller.findAll(USER, 2026, 12)).resolves.toEqual([
			SUMMARY
		]);
		expect(contactSummariesService.findAll).toHaveBeenCalledWith(
			USER.id,
			2026,
			12
		);
	});

	it("summarizes a contact in the user's month", async () => {
		await expect(
			controller.findOne(USER, 2026, 12, CONTACT_ID)
		).resolves.toBe(SUMMARY);
		expect(
			contactSummariesService.findOneWithLastEmail
		).toHaveBeenCalledWith(USER.id, 2026, 12, CONTACT_ID);
	});

	it("only sends an email from its own endpoint", async () => {
		await controller.findOne(USER, 2026, 12, CONTACT_ID);
		await controller.findAll(USER, 2026, 12);
		expect(mailService.send).not.toHaveBeenCalled();

		await controller.sendByEmail(USER, 2026, 12, CONTACT_ID, {});
		expect(contactSummariesService.findOneToSend).toHaveBeenCalledWith(
			USER.id,
			2026,
			12,
			CONTACT_ID
		);
		expect(mailService.send).toHaveBeenCalledTimes(1);
		expect(mailService.send).toHaveBeenCalledWith(
			"prici@example.com",
			expect.objectContaining({
				subject: "Resumen de diciembre 2026 con Ada",
				cc: [],
				replyTo: { name: USER.name, address: USER.email }
			})
		);
	});

	it("lets a failed delivery through", async () => {
		mailService.send.mockRejectedValueOnce(new MailSendError());

		await expect(
			controller.sendByEmail(USER, 2026, 12, CONTACT_ID, {})
		).rejects.toBeInstanceOf(MailSendError);
		expect(summaryHistoryService.recordEmail).not.toHaveBeenCalled();
	});

	it("records the summary it sent, once the mail server accepted it", async () => {
		const cc = ["ana@example.com"];

		await controller.sendByEmail(USER, 2026, 12, CONTACT_ID, { cc });

		expect(summaryHistoryService.recordEmail).toHaveBeenCalledTimes(1);
		expect(summaryHistoryService.recordEmail).toHaveBeenCalledWith(
			USER.id,
			{ year: 2026, month: 12 },
			{ to: "prici@example.com", summary: SUMMARY },
			cc
		);
		expect(contactSummariesService.findOneToSend).toHaveBeenCalledTimes(1);
		expect(mailService.send.mock.invocationCallOrder[0]).toBeLessThan(
			summaryHistoryService.recordEmail.mock.invocationCallOrder[0]
		);
	});
});
