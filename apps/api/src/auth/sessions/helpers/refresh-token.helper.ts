import { createHash, randomBytes } from "node:crypto";

import {
	REFRESH_TOKEN_BYTES,
	REUSE_GRACE_PERIOD_MS
} from "../sessions.constants";

export function generateRefreshToken(): string {
	return randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");
}

export function hashRefreshToken(refreshToken: string): string {
	return createHash("sha256").update(refreshToken).digest("hex");
}

export function sessionExpiresAt(
	loggedInAt: Date,
	maxLifetimeMs: number
): Date {
	return new Date(loggedInAt.getTime() + maxLifetimeMs);
}

export function refreshTokenExpiresAt(
	issuedAt: Date,
	lifetimeMs: number,
	sessionEndsAt: Date
): Date {
	return new Date(
		Math.min(issuedAt.getTime() + lifetimeMs, sessionEndsAt.getTime())
	);
}

export function isExpired(expiresAt: Date, now: Date): boolean {
	return expiresAt.getTime() <= now.getTime();
}

export function isWithinReuseGracePeriod(rotatedAt: Date, now: Date): boolean {
	return now.getTime() - rotatedAt.getTime() <= REUSE_GRACE_PERIOD_MS;
}

export function isAuthenticatedBeforePasswordChange(
	authenticatedAt: Date,
	passwordChangedAt: Date | null
): boolean {
	if (!passwordChangedAt) return false;

	return authenticatedAt.getTime() < passwordChangedAt.getTime();
}
