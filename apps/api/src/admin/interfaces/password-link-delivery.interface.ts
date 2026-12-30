import type { PasswordLinkDraft } from "../../password-links/interfaces/password-link-draft.interface";
import type { User } from "../../users/entities/user.entity";

export interface PasswordLinkDelivery {
	user: User;
	link: PasswordLinkDraft;
}
