import type { EmailLine } from "./email-line.interface";

export interface EmailGroup {
	heading: string;
	hint: string;
	lines: EmailLine[];
	subtotal: string;
}
