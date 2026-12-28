import { createHash } from "node:crypto";

const MS_PER_SECOND = 1_000;

export function hashRecordKey(key: string): string {
	return createHash("sha256").update(key).digest("hex");
}

export function recordExpiresAt(
	expiresInSeconds: number | undefined,
	now: Date
): Date | null {
	if (expiresInSeconds === undefined) return null;

	return new Date(now.getTime() + expiresInSeconds * MS_PER_SECOND);
}

export function isRecordExpired(expiresAt: Date | null, now: Date): boolean {
	return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}

export function isIssuedBeforePasswordChange(
	issuedAtSeconds: number,
	passwordChangedAt: Date | null
): boolean {
	if (!passwordChangedAt) return false;

	return (
		issuedAtSeconds <=
		Math.floor(passwordChangedAt.getTime() / MS_PER_SECOND)
	);
}
