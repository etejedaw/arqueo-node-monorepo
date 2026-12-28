import type { SafeHtml } from "@nestjs/mail";

export interface EmailContent {
	subject: string;
	text: string;
	html: SafeHtml;
}
