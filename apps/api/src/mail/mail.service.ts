import { Injectable, Logger } from "@nestjs/common";
import { Mailer, MailTransport } from "@nestjs/mail";

import { DisabledMailTransport } from "./disabled-mail.transport";
import type { BrandedEmail } from "./interfaces/branded-email.interface";
import type { EmailContent } from "./interfaces/email-content.interface";
import { MailDisabledError, MailSendError } from "./mail.errors";
import { renderBrandedEmail } from "./utils/render-branded-email";

@Injectable()
export class MailService {
	private readonly logger = new Logger(MailService.name);

	constructor(
		private readonly mailer: Mailer,
		private readonly transport: MailTransport
	) {}

	get isConfigured(): boolean {
		return !(this.transport instanceof DisabledMailTransport);
	}

	assertConfigured(): void {
		if (!this.isConfigured) throw new MailDisabledError();
	}

	async sendBranded(to: string, email: BrandedEmail): Promise<void> {
		await this.send(to, renderBrandedEmail(email));
	}

	async send(to: string, content: EmailContent): Promise<void> {
		this.assertConfigured();

		try {
			await this.mailer.send({
				to: { address: to },
				...content
			});
		} catch (error) {
			this.logger.error("Email could not be sent", error);
			throw new MailSendError();
		}
	}
}
