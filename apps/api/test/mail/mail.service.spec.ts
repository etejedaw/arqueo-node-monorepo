import { Logger } from "@nestjs/common";
import {
	html,
	InMemoryMailTransport,
	MailModule as NestMailModule,
	MailTransport
} from "@nestjs/mail";
import { Test } from "@nestjs/testing";

import { DisabledMailTransport } from "../../src/mail/disabled-mail.transport";
import { MailDisabledError, MailSendError } from "../../src/mail/mail.errors";
import { MailService } from "../../src/mail/mail.service";
import { EMAIL } from "../helpers/mail.helper";

describe("MailService", () => {
	let mailbox: InMemoryMailTransport;
	let service: MailService;

	beforeEach(async () => {
		mailbox = new InMemoryMailTransport();
		service = await createService(mailbox);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("sends the rendered email from the default sender", async () => {
		await service.sendBranded("camila@example.com", EMAIL);

		const mail = mailbox.assertSent({ to: "camila@example.com" });
		expect(mailbox.mails).toHaveLength(1);
		expect(mail.from.address).toBe("arqueo@example.com");
		expect(mail.subject).toBe(EMAIL.subject);
		expect(mail.link("/reset").searchParams.get("token")).toBe("abc");
		expect(mail.text).toContain(EMAIL.footnote);
	});

	it("sends content that is already rendered, deriving its text part", async () => {
		await service.send("camila@example.com", {
			subject: "Resumen",
			html: html`<p>Total: ${"$810.000"}</p>`
		});

		const mail = mailbox.assertSent({ to: "camila@example.com" });
		expect(mail.html).toBe("<p>Total: $810.000</p>");
		expect(mail.text).toBe("Total: $810.000");
	});

	it("throws MailSendError and logs the cause when the delivery fails", async () => {
		const cause = new Error("connection refused");
		const logError = jest
			.spyOn(Logger.prototype, "error")
			.mockImplementation();
		mailbox.failNext(cause);

		await expect(
			service.sendBranded("camila@example.com", EMAIL)
		).rejects.toBeInstanceOf(MailSendError);
		expect(logError).toHaveBeenCalledWith("Email could not be sent", cause);
	});

	it("never turns a list of addresses into several recipients", async () => {
		jest.spyOn(Logger.prototype, "error").mockImplementation();

		await expect(
			service.sendBranded("camila@example.com, diego@example.com", EMAIL)
		).rejects.toBeInstanceOf(MailSendError);
		mailbox.assertNotSent();
	});

	it("is configured with a real transport", () => {
		expect(service.isConfigured).toBe(true);
		expect(() => {
			service.assertConfigured();
		}).not.toThrow();
	});

	it("throws MailDisabledError without a mail server", async () => {
		const disabled = await createService(new DisabledMailTransport());

		expect(disabled.isConfigured).toBe(false);
		expect(() => {
			disabled.assertConfigured();
		}).toThrow(MailDisabledError);
		await expect(
			disabled.sendBranded("camila@example.com", EMAIL)
		).rejects.toBeInstanceOf(MailDisabledError);
	});
});

async function createService(transport: MailTransport): Promise<MailService> {
	const moduleRef = await Test.createTestingModule({
		imports: [
			NestMailModule.forRoot({
				transport,
				from: "Arqueo <arqueo@example.com>",
				retry: false
			})
		],
		providers: [MailService]
	}).compile();

	return moduleRef.get(MailService);
}
