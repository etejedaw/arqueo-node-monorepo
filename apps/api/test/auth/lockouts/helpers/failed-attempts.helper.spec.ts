import { FailedAttempts } from "../../../../src/auth/lockouts/helpers/failed-attempts.helper";
import { LockoutPolicy } from "../../../../src/auth/lockouts/interfaces/lockout-policy.interface";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const WINDOW_MS = 60 * 60_000;
const LOCK_MS = 30 * 60_000;
const KEY = "ada@arqueo.local";
const OTHER_KEY = "grace@arqueo.local";
const POLICY: LockoutPolicy = {
	maxFailedAttempts: 3,
	failedAttemptsWindowMs: WINDOW_MS,
	lockDurationMs: LOCK_MS
};

function after(date: Date, ms: number): Date {
	return new Date(date.getTime() + ms);
}

describe("FailedAttempts", () => {
	let attempts: FailedAttempts;

	function failTimes(key: string, times: number, now = NOW): void {
		for (let failure = 0; failure < times; failure++)
			attempts.recordFailure(key, now);
	}

	beforeEach(() => {
		attempts = new FailedAttempts(POLICY);
	});

	describe("tryReserve", () => {
		it("reserves as many simultaneous attempts as the limit and refuses the next one", () => {
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(false);
		});

		it("counts the pending attempts of each key apart", () => {
			attempts.tryReserve(KEY, NOW);
			attempts.tryReserve(KEY, NOW);
			attempts.tryReserve(KEY, NOW);

			expect(attempts.tryReserve(OTHER_KEY, NOW)).toBe(true);
		});

		it("counts the recorded failures along with the pending attempts", () => {
			failTimes(KEY, 2);

			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(false);
		});

		it("refuses while locked and reserves again once the lock is over", () => {
			failTimes(KEY, 3);

			expect(attempts.tryReserve(KEY, after(NOW, LOCK_MS - 1))).toBe(
				false
			);
			expect(attempts.tryReserve(KEY, after(NOW, LOCK_MS))).toBe(true);
		});
	});

	describe("release", () => {
		it("gives back one pending attempt", () => {
			attempts.tryReserve(KEY, NOW);
			attempts.tryReserve(KEY, NOW);
			attempts.tryReserve(KEY, NOW);

			attempts.release(KEY);

			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(false);
		});

		it("does nothing for a key without pending attempts", () => {
			attempts.release(KEY);

			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
			expect(attempts.tryReserve(KEY, NOW)).toBe(false);
		});
	});

	describe("recordFailure", () => {
		it("locks the key when the failures reach the limit", () => {
			failTimes(KEY, 3);

			expect(attempts.lockedUntil(KEY, NOW)).toEqual(after(NOW, LOCK_MS));
		});

		it("does not lock other keys", () => {
			failTimes(KEY, 3);

			expect(attempts.lockedUntil(OTHER_KEY, NOW)).toBeNull();
		});
	});

	describe("reset", () => {
		it("forgets the failures and the lock of the key", () => {
			failTimes(KEY, 3);

			attempts.reset(KEY);

			expect(attempts.lockedUntil(KEY, NOW)).toBeNull();
			expect(attempts.tryReserve(KEY, NOW)).toBe(true);
		});

		it("keeps the failures of other keys", () => {
			failTimes(KEY, 3);
			failTimes(OTHER_KEY, 3);

			attempts.reset(KEY);

			expect(attempts.lockedUntil(OTHER_KEY, NOW)).toEqual(
				after(NOW, LOCK_MS)
			);
		});
	});

	describe("lockedUntil", () => {
		it("is null for a key without failures", () => {
			expect(attempts.lockedUntil(KEY, NOW)).toBeNull();
		});

		it("is null for a key with failures under the limit", () => {
			failTimes(KEY, 2);

			expect(attempts.lockedUntil(KEY, NOW)).toBeNull();
		});

		it("is null once the lock is over", () => {
			failTimes(KEY, 3);

			expect(attempts.lockedUntil(KEY, after(NOW, LOCK_MS))).toBeNull();
		});
	});
});
