import { LockoutPolicy } from "../interfaces/lockout-policy.interface";
import { LoginAttempt } from "../interfaces/login-attempt.interface";
import {
	hasReachedAttemptLimit,
	isExpired,
	isLocked,
	registerFailure
} from "./login-attempt.helper";

export class FailedAttempts {
	private readonly attemptsByKey = new Map<string, LoginAttempt>();
	private readonly pendingAttemptsByKey = new Map<string, number>();

	constructor(private readonly policy: LockoutPolicy) {}

	tryReserve(key: string, now: Date): boolean {
		const pendingAttempts = this.pendingAttemptsByKey.get(key) ?? 0;
		const reachedAttemptLimit = hasReachedAttemptLimit(
			this.attemptsByKey.get(key),
			pendingAttempts,
			this.policy,
			now
		);
		if (reachedAttemptLimit) return false;

		this.pendingAttemptsByKey.set(key, pendingAttempts + 1);
		return true;
	}

	release(key: string): void {
		const pendingAttempts = this.pendingAttemptsByKey.get(key) ?? 0;
		if (pendingAttempts <= 1) this.pendingAttemptsByKey.delete(key);
		else this.pendingAttemptsByKey.set(key, pendingAttempts - 1);
	}

	recordFailure(key: string, now: Date): boolean {
		this.removeExpired(now);
		const previous = this.attemptsByKey.get(key);
		const attempt = registerFailure(previous, this.policy, now);
		this.attemptsByKey.set(key, attempt);

		return !isLocked(previous, now) && isLocked(attempt, now);
	}

	reset(key: string): void {
		this.attemptsByKey.delete(key);
	}

	lockedUntil(key: string, now: Date): Date | null {
		const attempt = this.attemptsByKey.get(key);

		return isLocked(attempt, now) ? attempt.lockedUntil : null;
	}

	private removeExpired(now: Date): void {
		for (const [key, attempt] of this.attemptsByKey)
			if (isExpired(attempt, this.policy, now))
				this.attemptsByKey.delete(key);
	}
}
