import { createHash, randomBytes } from "node:crypto";

import { PASSWORD_LINK_TOKEN_BYTES } from "../password-links.constants";

export function generatePasswordLinkToken(): string {
	return randomBytes(PASSWORD_LINK_TOKEN_BYTES).toString("base64url");
}

export function hashPasswordLinkToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}
