import type { SafeHtml } from "@nestjs/mail";

export interface RenderedSummary {
	subject: string;
	html: SafeHtml;
}
