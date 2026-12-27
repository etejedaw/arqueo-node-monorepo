import {
	hasReachedAttemptLimit,
	isExpired,
	isLocked,
	registerFailure
} from "../../../../src/auth/lockouts/helpers/login-attempt.helper";
import { LockoutPolicy } from "../../../../src/auth/lockouts/interfaces/lockout-policy.interface";
import { LoginAttempt } from "../../../../src/auth/lockouts/interfaces/login-attempt.interface";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const WINDOW_MS = 60 * 60_000;
const LOCK_MS = 30 * 60_000;
const POLICY: LockoutPolicy = {
	maxFailedAttempts: 3,
	failedAttemptsWindowMs: WINDOW_MS,
	lockDurationMs: LOCK_MS
};

function after(date: Date, ms: number): Date {
	return new Date(date.getTime() + ms);
}

function buildAttempt(overrides: Partial<LoginAttempt> = {}): LoginAttempt {
	return {
		failedAttempts: 1,
		lastFailureAt: NOW,
		lockedUntil: null,
		...overrides
	};
}

describe("isLocked", () => {
	it("is false without an attempt", () => {
		expect(isLocked(undefined, NOW)).toBe(false);
	});

	it("is false for an attempt that is not locked", () => {
		expect(isLocked(buildAttempt(), NOW)).toBe(false);
	});

	it("is true until the last millisecond of the lock", () => {
		expect(
			isLocked(buildAttempt({ lockedUntil: after(NOW, 1) }), NOW)
		).toBe(true);
	});

	it("is false at the exact end of the lock", () => {
		expect(isLocked(buildAttempt({ lockedUntil: NOW }), NOW)).toBe(false);
	});
});

describe("isExpired", () => {
	it("is false inside the window since the last failure", () => {
		const attempt = buildAttempt({
			lastFailureAt: after(NOW, -WINDOW_MS + 1)
		});

		expect(isExpired(attempt, POLICY, NOW)).toBe(false);
	});

	it("is true once the window since the last failure is over", () => {
		const attempt = buildAttempt({ lastFailureAt: after(NOW, -WINDOW_MS) });

		expect(isExpired(attempt, POLICY, NOW)).toBe(true);
	});

	it("follows the end of the lock, not the window, for a locked attempt", () => {
		const attempt = buildAttempt({
			lastFailureAt: after(NOW, -WINDOW_MS),
			lockedUntil: after(NOW, 1)
		});

		expect(isExpired(attempt, POLICY, NOW)).toBe(false);
		expect(isExpired(attempt, POLICY, after(NOW, 1))).toBe(true);
	});
});

describe("registerFailure", () => {
	it("starts counting at one without a previous attempt", () => {
		expect(registerFailure(undefined, POLICY, NOW)).toEqual({
			failedAttempts: 1,
			lastFailureAt: NOW,
			lockedUntil: null
		});
	});

	it("adds to the failures inside the window", () => {
		const attempt = buildAttempt({ lastFailureAt: after(NOW, -1_000) });

		expect(registerFailure(attempt, POLICY, NOW).failedAttempts).toBe(2);
	});

	it("starts over once the window is over", () => {
		const attempt = buildAttempt({
			failedAttempts: 2,
			lastFailureAt: after(NOW, -WINDOW_MS)
		});

		expect(registerFailure(attempt, POLICY, NOW).failedAttempts).toBe(1);
	});

	it("locks for the lock duration when the failures reach the limit", () => {
		const attempt = buildAttempt({ failedAttempts: 2 });

		expect(registerFailure(attempt, POLICY, NOW)).toEqual({
			failedAttempts: 3,
			lastFailureAt: NOW,
			lockedUntil: after(NOW, LOCK_MS)
		});
	});
});

describe("hasReachedAttemptLimit", () => {
	it("is false without failures or pending attempts", () => {
		expect(hasReachedAttemptLimit(undefined, 0, POLICY, NOW)).toBe(false);
	});

	it("is true while locked", () => {
		const attempt = buildAttempt({ lockedUntil: after(NOW, 1) });

		expect(hasReachedAttemptLimit(attempt, 0, POLICY, NOW)).toBe(true);
	});

	it("counts the pending attempts along with the failures", () => {
		const attempt = buildAttempt({ failedAttempts: 1 });

		expect(hasReachedAttemptLimit(attempt, 1, POLICY, NOW)).toBe(false);
		expect(hasReachedAttemptLimit(attempt, 2, POLICY, NOW)).toBe(true);
	});

	it("ignores the failures of an expired attempt", () => {
		const attempt = buildAttempt({
			failedAttempts: 2,
			lastFailureAt: after(NOW, -WINDOW_MS)
		});

		expect(hasReachedAttemptLimit(attempt, 2, POLICY, NOW)).toBe(false);
	});

	it("is true with as many pending attempts as the limit", () => {
		expect(hasReachedAttemptLimit(undefined, 3, POLICY, NOW)).toBe(true);
	});
});
