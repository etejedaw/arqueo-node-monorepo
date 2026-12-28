import type { EmailItem } from "./email-item.interface";

export interface EmailLine {
	description: string;
	detail: string;
	amount: string;
	items: EmailItem[];
}
