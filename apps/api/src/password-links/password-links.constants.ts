import type { PasswordLinkKind } from "./types/password-link-kind.type";

const MS_PER_MINUTE = 60_000;

export const MS_PER_HOUR = 60 * MS_PER_MINUTE;

export const PASSWORD_LINK_TOKEN_BYTES = 32;

export const PASSWORD_LINK_LIFETIME_HOURS: Readonly<
	Record<PasswordLinkKind, number>
> = { recovery: 1, reset: 24 };

export const RECOVERY_WAIT_MS = 5 * MS_PER_MINUTE;

export const RECOVER_PASSWORD_PATH = "/recover-password";
