import type { BrandedEmail } from "../../mail/interfaces/branded-email.interface";

export interface RecoveryEmail {
	to: string;
	content: BrandedEmail;
}
