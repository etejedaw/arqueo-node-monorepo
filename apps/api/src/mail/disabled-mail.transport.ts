import { MailTransport, MailTransportResult } from "@nestjs/mail";

import { MailDisabledError } from "./mail.errors";

export class DisabledMailTransport extends MailTransport {
	send(): Promise<MailTransportResult> {
		return Promise.reject(new MailDisabledError());
	}
}
