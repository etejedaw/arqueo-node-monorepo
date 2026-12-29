import { Injectable } from "@nestjs/common";

import { FailedAttempts } from "./helpers/failed-attempts.helper";
import {
	FAILED_ATTEMPTS_WINDOW_MS,
	LOCK_DURATION_MS,
	MAX_FAILED_ATTEMPTS_PER_EMAIL,
	MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP
} from "./lockouts.constants";

@Injectable()
export class LockoutsService {
	private readonly failuresByEmailAndIp = new FailedAttempts({
		maxFailedAttempts: MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP,
		failedAttemptsWindowMs: FAILED_ATTEMPTS_WINDOW_MS,
		lockDurationMs: LOCK_DURATION_MS
	});
	private readonly failuresByEmail = new FailedAttempts({
		maxFailedAttempts: MAX_FAILED_ATTEMPTS_PER_EMAIL,
		failedAttemptsWindowMs: FAILED_ATTEMPTS_WINDOW_MS,
		lockDurationMs: LOCK_DURATION_MS
	});

	tryReserveAttempt(email: string, ip: string): Promise<boolean> {
		const now = new Date();
		if (!this.failuresByEmail.tryReserve(email, now))
			return Promise.resolve(false);

		const emailAndIp = toEmailAndIpKey(email, ip);
		if (this.failuresByEmailAndIp.tryReserve(emailAndIp, now))
			return Promise.resolve(true);

		this.failuresByEmail.release(email);
		return Promise.resolve(false);
	}

	releaseAttempt(email: string, ip: string): Promise<void> {
		this.failuresByEmail.release(email);
		this.failuresByEmailAndIp.release(toEmailAndIpKey(email, ip));

		return Promise.resolve();
	}

	recordFailure(email: string, ip: string): Promise<boolean> {
		const now = new Date();
		const lockedEmail = this.failuresByEmail.recordFailure(email, now);
		const lockedEmailAndIp = this.failuresByEmailAndIp.recordFailure(
			toEmailAndIpKey(email, ip),
			now
		);

		return Promise.resolve(lockedEmail || lockedEmailAndIp);
	}

	reset(email: string, ip: string): Promise<void> {
		this.failuresByEmailAndIp.reset(toEmailAndIpKey(email, ip));

		return Promise.resolve();
	}

	lockedUntil(email: string, ip: string): Promise<Date | null> {
		const now = new Date();
		const locks = [
			this.failuresByEmail.lockedUntil(email, now),
			this.failuresByEmailAndIp.lockedUntil(
				toEmailAndIpKey(email, ip),
				now
			)
		].filter(lockedUntil => lockedUntil !== null);
		if (locks.length === 0) return Promise.resolve(null);

		return Promise.resolve(
			new Date(Math.max(...locks.map(lock => lock.getTime())))
		);
	}
}

function toEmailAndIpKey(email: string, ip: string): string {
	return JSON.stringify([email, ip]);
}
