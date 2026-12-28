import type { MailAddressInput, SafeHtml } from "@nestjs/mail";

export interface EmailContent {
	subject: string;
	text?: string;
	html: SafeHtml;
	cc?: string[];
	replyTo?: MailAddressInput;
}
