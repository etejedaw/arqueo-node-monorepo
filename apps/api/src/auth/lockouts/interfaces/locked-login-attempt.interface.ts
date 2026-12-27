import { LoginAttempt } from "./login-attempt.interface";

export interface LockedLoginAttempt extends LoginAttempt {
	lockedUntil: Date;
}
