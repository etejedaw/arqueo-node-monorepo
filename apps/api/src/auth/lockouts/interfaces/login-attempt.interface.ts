export interface LoginAttempt {
	failedAttempts: number;
	lastFailureAt: Date;
	lockedUntil: Date | null;
}
