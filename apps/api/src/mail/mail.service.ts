import { Injectable, Logger } from "@nestjs/common";
import { Mailer, MailTransport } from "@nestjs/mail";

import { DisabledMailTransport } from "./disabled-mail.transport";
import type { BrandedEmail } from "./interfaces/branded-email.interface";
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

	async send(to: string, email: BrandedEmail): Promise<void> {
		this.assertConfigured();

		try {
			await this.mailer.send({
				to: { address: to },
				...renderBrandedEmail(email)
			});
		} catch (error) {
			this.logger.error("Email could not be sent", error);
			throw new MailSendError();
		}
	}
}
