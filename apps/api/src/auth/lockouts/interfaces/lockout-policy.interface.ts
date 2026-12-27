export interface LockoutPolicy {
	maxFailedAttempts: number;
	failedAttemptsWindowMs: number;
	lockDurationMs: number;
}
