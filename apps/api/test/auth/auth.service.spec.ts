import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";

import {
	InvalidCredentialsError,
	LoginLockedError
} from "../../src/auth/auth.errors";
import { AuthService } from "../../src/auth/auth.service";
import { LockoutsService } from "../../src/auth/lockouts/lockouts.service";
import { InvalidRefreshTokenError } from "../../src/auth/sessions/sessions.errors";
import { SessionsService } from "../../src/auth/sessions/sessions.service";
import { HashingService } from "../../src/common/hashing/hashing.service";
import { SecurityLogService } from "../../src/security-log/security-log.service";
import { User } from "../../src/users/entities/user.entity";
import {
	CurrentPasswordIncorrectError,
	UserNotFoundError
} from "../../src/users/users.errors";
import { UsersService } from "../../src/users/users.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const TIMESTAMP = new Date("2026-09-01T12:00:00.000Z");
const HASHED_PASSWORD = "$2b$12$hashed";
const ACCESS_TOKEN = "header.payload.signature";
const REFRESH_TOKEN = "current-refresh-token";
const SESSION_ID = "6a0d5c0e-7f52-4b8e-9d0b-3f3c0e9a1b22";
const USER_AGENT = "Mozilla/5.0 (Macintosh) Firefox/140.0";
const IP = "203.0.113.10";
const ORIGIN = { ip: IP, userAgent: USER_AGENT };
const LOCKED_UNTIL = new Date("2026-09-01T13:00:00.000Z");
const ISSUED_REFRESH_TOKEN = {
	sessionId: SESSION_ID,
	token: "issued-refresh-token",
	expiresAt: new Date("2026-09-08T12:00:00.000Z")
};

const CREDENTIALS = {
	email: "ada@arqueo.local",
	password: "correct horse battery staple"
};

function buildUser(overrides: Partial<User> = {}): User {
	return Object.assign(new User(), {
		id: USER_ID,
		name: "Ada Lovelace",
		email: "ada@arqueo.local",
		password: "hashed-password",
		isAdmin: false,
		createdAt: TIMESTAMP,
		updatedAt: TIMESTAMP,
		deletedAt: null,
		...overrides
	});
}

describe("AuthService", () => {
	let service: AuthService;
	let usersService: {
		findByEmail: jest.Mock;
		findById: jest.Mock;
		changePassword: jest.Mock;
	};
	const manager = {};
	const dataSource = {
		transaction: (work: (transaction: object) => Promise<void>) =>
			work(manager)
	};
	let hashingService: { hash: jest.Mock; verify: jest.Mock };
	let jwtService: { signAsync: jest.Mock };
	let sessionsService: {
		create: jest.Mock;
		findOwnerId: jest.Mock;
		rotate: jest.Mock;
		revoke: jest.Mock;
		keepOnlyAfterPasswordChange: jest.Mock;
	};
	let securityLogService: { record: jest.Mock; recordFailedLogin: jest.Mock };
	let lockoutsService: {
		tryReserveAttempt: jest.Mock;
		releaseAttempt: jest.Mock;
		recordFailure: jest.Mock;
		reset: jest.Mock;
		lockedUntil: jest.Mock;
	};

	beforeEach(async () => {
		usersService = {
			findByEmail: jest.fn(),
			findById: jest.fn(),
			changePassword: jest.fn()
		};
		hashingService = {
			hash: jest.fn().mockResolvedValue(HASHED_PASSWORD),
			verify: jest.fn()
		};
		jwtService = { signAsync: jest.fn().mockResolvedValue(ACCESS_TOKEN) };
		sessionsService = {
			create: jest.fn().mockResolvedValue(ISSUED_REFRESH_TOKEN),
			findOwnerId: jest.fn(),
			rotate: jest.fn(),
			revoke: jest.fn(),
			keepOnlyAfterPasswordChange: jest.fn()
		};
		securityLogService = {
			record: jest.fn(),
			recordFailedLogin: jest.fn()
		};
		lockoutsService = {
			tryReserveAttempt: jest.fn().mockResolvedValue(true),
			releaseAttempt: jest.fn().mockResolvedValue(undefined),
			recordFailure: jest.fn().mockResolvedValue(false),
			reset: jest.fn().mockResolvedValue(undefined),
			lockedUntil: jest.fn().mockResolvedValue(LOCKED_UNTIL)
		};

		const moduleRef = await Test.createTestingModule({
			providers: [
				AuthService,
				{ provide: UsersService, useValue: usersService },
				{ provide: HashingService, useValue: hashingService },
				{ provide: JwtService, useValue: jwtService },
				{ provide: SessionsService, useValue: sessionsService },
				{ provide: LockoutsService, useValue: lockoutsService },
				{ provide: SecurityLogService, useValue: securityLogService },
				{ provide: DataSource, useValue: dataSource }
			]
		}).compile();

		await moduleRef.init();
		service = moduleRef.get(AuthService);
	});

	describe("login", () => {
		it("returns the access token and a new refresh token when the credentials are valid", async () => {
			usersService.findByEmail.mockResolvedValue(buildUser());
			hashingService.verify.mockResolvedValue(true);

			await expect(service.login(CREDENTIALS, ORIGIN)).resolves.toEqual({
				accessToken: ACCESS_TOKEN,
				refreshToken: ISSUED_REFRESH_TOKEN
			});
			expect(usersService.findByEmail).toHaveBeenCalledWith(
				CREDENTIALS.email
			);
			expect(sessionsService.create).toHaveBeenCalledWith(
				USER_ID,
				ORIGIN
			);
		});

		it("signs the token with the user id as the subject and the session it belongs to", async () => {
			usersService.findByEmail.mockResolvedValue(buildUser());
			hashingService.verify.mockResolvedValue(true);

			await service.login(CREDENTIALS, ORIGIN);

			expect(jwtService.signAsync).toHaveBeenCalledWith({
				sub: USER_ID,
				sid: SESSION_ID
			});
		});

		it("compares the given password against the stored hash", async () => {
			const user = buildUser();
			usersService.findByEmail.mockResolvedValue(user);
			hashingService.verify.mockResolvedValue(true);

			await service.login(CREDENTIALS, ORIGIN);

			expect(hashingService.verify).toHaveBeenCalledWith(
				CREDENTIALS.password,
				user.password
			);
		});

		it("throws InvalidCredentialsError when the password does not match", async () => {
			usersService.findByEmail.mockResolvedValue(buildUser());
			hashingService.verify.mockResolvedValue(false);

			await expect(
				service.login(CREDENTIALS, ORIGIN)
			).rejects.toBeInstanceOf(InvalidCredentialsError);
			expect(jwtService.signAsync).not.toHaveBeenCalled();
			expect(sessionsService.create).not.toHaveBeenCalled();
		});

		it("throws InvalidCredentialsError when no active user has that email, after comparing the password against a dummy hash", async () => {
			usersService.findByEmail.mockResolvedValue(null);
			hashingService.verify.mockResolvedValue(false);

			await expect(
				service.login(CREDENTIALS, ORIGIN)
			).rejects.toBeInstanceOf(InvalidCredentialsError);
			expect(hashingService.verify).toHaveBeenCalledWith(
				CREDENTIALS.password,
				HASHED_PASSWORD
			);
			expect(jwtService.signAsync).not.toHaveBeenCalled();
			expect(sessionsService.create).not.toHaveBeenCalled();
		});

		it("throws InvalidCredentialsError when no active user has that email, even if the password matches the dummy hash", async () => {
			usersService.findByEmail.mockResolvedValue(null);
			hashingService.verify.mockResolvedValue(true);

			await expect(
				service.login(CREDENTIALS, ORIGIN)
			).rejects.toBeInstanceOf(InvalidCredentialsError);
			expect(jwtService.signAsync).not.toHaveBeenCalled();
			expect(sessionsService.create).not.toHaveBeenCalled();
		});

		it("hashes a random value once at startup as the dummy hash and reuses it on every login without a user", async () => {
			usersService.findByEmail.mockResolvedValue(null);
			hashingService.verify.mockResolvedValue(false);

			await expect(
				service.login(CREDENTIALS, ORIGIN)
			).rejects.toBeInstanceOf(InvalidCredentialsError);
			await expect(
				service.login(CREDENTIALS, ORIGIN)
			).rejects.toBeInstanceOf(InvalidCredentialsError);

			expect(hashingService.hash).toHaveBeenCalledTimes(1);
			expect(hashingService.hash).not.toHaveBeenCalledWith(
				CREDENTIALS.password
			);
			expect(hashingService.verify).toHaveBeenCalledTimes(2);
			expect(hashingService.verify).toHaveBeenNthCalledWith(
				2,
				CREDENTIALS.password,
				HASHED_PASSWORD
			);
		});

		it("rethrows an unexpected error from the users service untouched", async () => {
			const error = new Error("connection lost");
			usersService.findByEmail.mockRejectedValue(error);

			await expect(service.login(CREDENTIALS, ORIGIN)).rejects.toBe(
				error
			);
		});

		describe("lockout by failed attempts", () => {
			it("reserves the attempt for the email and the IP before looking the account up", async () => {
				usersService.findByEmail.mockResolvedValue(buildUser());
				hashingService.verify.mockResolvedValue(true);

				await service.login(CREDENTIALS, ORIGIN);

				expect(lockoutsService.tryReserveAttempt).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
				expect(
					lockoutsService.tryReserveAttempt.mock
						.invocationCallOrder[0]
				).toBeLessThan(
					usersService.findByEmail.mock.invocationCallOrder[0]
				);
			});

			it("resets the counter of the email and the IP and releases the attempt after a correct password", async () => {
				usersService.findByEmail.mockResolvedValue(buildUser());
				hashingService.verify.mockResolvedValue(true);

				await service.login(CREDENTIALS, ORIGIN);

				expect(lockoutsService.reset).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
				expect(lockoutsService.recordFailure).not.toHaveBeenCalled();
				expect(lockoutsService.releaseAttempt).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
			});

			it("records a failure and releases the attempt after a wrong password", async () => {
				usersService.findByEmail.mockResolvedValue(buildUser());
				hashingService.verify.mockResolvedValue(false);

				await expect(
					service.login(CREDENTIALS, ORIGIN)
				).rejects.toBeInstanceOf(InvalidCredentialsError);
				expect(lockoutsService.recordFailure).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
				expect(lockoutsService.reset).not.toHaveBeenCalled();
				expect(lockoutsService.releaseAttempt).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
			});

			it("records a failure for an email without an active user, the same as a wrong password", async () => {
				usersService.findByEmail.mockResolvedValue(null);
				hashingService.verify.mockResolvedValue(false);

				await expect(
					service.login(CREDENTIALS, ORIGIN)
				).rejects.toBeInstanceOf(InvalidCredentialsError);
				expect(lockoutsService.recordFailure).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
				expect(lockoutsService.releaseAttempt).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
			});

			it.each([true, false])(
				"logs the failed login, telling whether it caused a lock (%s)",
				async causedLock => {
					usersService.findByEmail.mockResolvedValue(null);
					hashingService.verify.mockResolvedValue(false);
					lockoutsService.recordFailure.mockResolvedValue(causedLock);

					await expect(
						service.login(CREDENTIALS, ORIGIN)
					).rejects.toBeInstanceOf(InvalidCredentialsError);

					expect(
						securityLogService.recordFailedLogin
					).toHaveBeenCalledWith(
						CREDENTIALS.email,
						ORIGIN,
						causedLock
					);
				}
			);

			it("does not hide that the failed login could not be logged", async () => {
				usersService.findByEmail.mockResolvedValue(null);
				hashingService.verify.mockResolvedValue(false);
				securityLogService.recordFailedLogin.mockRejectedValue(
					new Error("connection lost")
				);

				await expect(
					service.login(CREDENTIALS, ORIGIN)
				).rejects.toThrow("connection lost");
			});

			it("throws LoginLockedError with the end of the lock without looking the account up, verifying the password or counting a failure", async () => {
				lockoutsService.tryReserveAttempt.mockResolvedValue(false);

				const error: unknown = await service
					.login(CREDENTIALS, ORIGIN)
					.catch((rejection: unknown) => rejection);

				expect(error).toBeInstanceOf(LoginLockedError);
				expect((error as LoginLockedError).lockedUntil).toEqual(
					LOCKED_UNTIL
				);
				expect(lockoutsService.lockedUntil).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
				expect(usersService.findByEmail).not.toHaveBeenCalled();
				expect(hashingService.verify).not.toHaveBeenCalled();
				expect(lockoutsService.recordFailure).not.toHaveBeenCalled();
				expect(
					securityLogService.recordFailedLogin
				).not.toHaveBeenCalled();
				expect(lockoutsService.releaseAttempt).not.toHaveBeenCalled();
				expect(sessionsService.create).not.toHaveBeenCalled();
			});

			it("throws LoginLockedError without the end of the lock when a burst holds every attempt", async () => {
				lockoutsService.tryReserveAttempt.mockResolvedValue(false);
				lockoutsService.lockedUntil.mockResolvedValue(null);

				await expect(
					service.login(CREDENTIALS, ORIGIN)
				).rejects.toEqual(new LoginLockedError(null));
			});

			it("releases the attempt without counting a failure when the users service fails", async () => {
				usersService.findByEmail.mockRejectedValue(
					new Error("connection lost")
				);

				await expect(
					service.login(CREDENTIALS, ORIGIN)
				).rejects.toThrow("connection lost");
				expect(lockoutsService.recordFailure).not.toHaveBeenCalled();
				expect(lockoutsService.releaseAttempt).toHaveBeenCalledWith(
					CREDENTIALS.email,
					IP
				);
			});
		});
	});

	describe("refresh", () => {
		beforeEach(() => {
			sessionsService.findOwnerId.mockResolvedValue(USER_ID);
			usersService.findById.mockResolvedValue(buildUser());
			sessionsService.rotate.mockResolvedValue({
				userId: USER_ID,
				replacement: ISSUED_REFRESH_TOKEN
			});
		});

		it("rotates the token and signs a new access token for its owner", async () => {
			await expect(
				service.refresh(REFRESH_TOKEN, ORIGIN)
			).resolves.toEqual({
				accessToken: ACCESS_TOKEN,
				refreshToken: ISSUED_REFRESH_TOKEN
			});
			expect(usersService.findById).toHaveBeenCalledWith(
				USER_ID,
				"active"
			);
			expect(sessionsService.rotate).toHaveBeenCalledWith(
				REFRESH_TOKEN,
				ORIGIN
			);
			expect(jwtService.signAsync).toHaveBeenCalledWith({
				sub: USER_ID,
				sid: SESSION_ID
			});
		});

		it("throws InvalidRefreshTokenError without a token", async () => {
			await expect(
				service.refresh(undefined, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(sessionsService.findOwnerId).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError when the token has no owner", async () => {
			sessionsService.findOwnerId.mockResolvedValue(null);

			await expect(
				service.refresh(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(sessionsService.rotate).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without rotating when the owner is not active", async () => {
			usersService.findById.mockRejectedValue(
				new UserNotFoundError(USER_ID)
			);

			await expect(
				service.refresh(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(sessionsService.rotate).not.toHaveBeenCalled();
			expect(jwtService.signAsync).not.toHaveBeenCalled();
		});

		it("rethrows an unexpected error from the users service untouched", async () => {
			const error = new Error("connection lost");
			usersService.findById.mockRejectedValue(error);

			await expect(service.refresh(REFRESH_TOKEN, ORIGIN)).rejects.toBe(
				error
			);
		});
	});

	describe("changePassword", () => {
		const change = {
			currentPassword: "OldPass123",
			password: "NewPass123"
		};

		it("changes the password and keeps only the current session, in the same transaction", async () => {
			await service.changePassword(USER_ID, SESSION_ID, change, ORIGIN);

			expect(usersService.changePassword).toHaveBeenCalledWith(
				manager,
				USER_ID,
				change
			);
			expect(
				sessionsService.keepOnlyAfterPasswordChange
			).toHaveBeenCalledWith(manager, USER_ID, SESSION_ID);
			expect(securityLogService.record).toHaveBeenCalledWith(manager, {
				type: "password_changed",
				userId: USER_ID,
				actorId: USER_ID,
				origin: ORIGIN
			});
		});

		it("closes no session when the password was not changed", async () => {
			const error = new CurrentPasswordIncorrectError();
			usersService.changePassword.mockRejectedValue(error);

			await expect(
				service.changePassword(USER_ID, SESSION_ID, change, ORIGIN)
			).rejects.toBe(error);
			expect(
				sessionsService.keepOnlyAfterPasswordChange
			).not.toHaveBeenCalled();
			expect(securityLogService.record).not.toHaveBeenCalled();
		});
	});

	describe("logout", () => {
		it("revokes the given token", async () => {
			await service.logout(REFRESH_TOKEN);

			expect(sessionsService.revoke).toHaveBeenCalledWith(REFRESH_TOKEN);
		});

		it("does nothing without a token", async () => {
			await service.logout(undefined);

			expect(sessionsService.revoke).not.toHaveBeenCalled();
		});
	});
});
