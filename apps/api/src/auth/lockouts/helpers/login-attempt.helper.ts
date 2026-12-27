import { LockedLoginAttempt } from "../interfaces/locked-login-attempt.interface";
import { LockoutPolicy } from "../interfaces/lockout-policy.interface";
import { LoginAttempt } from "../interfaces/login-attempt.interface";

export function isLocked(
	attempt: LoginAttempt | undefined,
	now: Date
): attempt is LockedLoginAttempt {
	return !!attempt?.lockedUntil && attempt.lockedUntil > now;
}

export function isExpired(
	attempt: LoginAttempt,
	policy: LockoutPolicy,
	now: Date
): boolean {
	if (attempt.lockedUntil) return attempt.lockedUntil <= now;

	return (
		now.getTime() - attempt.lastFailureAt.getTime() >=
		policy.failedAttemptsWindowMs
	);
}

export function registerFailure(
	attempt: LoginAttempt | undefined,
	policy: LockoutPolicy,
	now: Date
): LoginAttempt {
	const failedAttempts = currentFailures(attempt, policy, now) + 1;
	const lockedUntil =
		failedAttempts >= policy.maxFailedAttempts
			? new Date(now.getTime() + policy.lockDurationMs)
			: null;

	return { failedAttempts, lastFailureAt: now, lockedUntil };
}

export function hasReachedAttemptLimit(
	attempt: LoginAttempt | undefined,
	pendingAttempts: number,
	policy: LockoutPolicy,
	now: Date
): boolean {
	if (isLocked(attempt, now)) return true;

	return (
		currentFailures(attempt, policy, now) + pendingAttempts >=
		policy.maxFailedAttempts
	);
}

function currentFailures(
	attempt: LoginAttempt | undefined,
	policy: LockoutPolicy,
	now: Date
): number {
	return attempt && !isExpired(attempt, policy, now)
		? attempt.failedAttempts
		: 0;
}
