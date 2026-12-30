import type { PasswordLinkKind } from "../types/password-link-kind.type";

export interface PasswordLinkDraft {
	kind: PasswordLinkKind;
	token: string;
	expiresInHours: number;
}
