import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { LessThanOrEqual } from "typeorm";

import { RefreshToken } from "../../../src/auth/sessions/entities/refresh-token.entity";
import { hashRefreshToken } from "../../../src/auth/sessions/helpers/refresh-token.helper";
import { REUSE_GRACE_PERIOD_MS } from "../../../src/auth/sessions/sessions.constants";
import {
	InvalidRefreshTokenError,
	RefreshTokenAlreadyRotatedError
} from "../../../src/auth/sessions/sessions.errors";
import { SessionsService } from "../../../src/auth/sessions/sessions.service";
import { sessionsConfig } from "../../../src/common/config/auth.config";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const REFRESH_TOKEN_ID = "8d2b6f4e-1c3a-4e5b-9f7d-0a1b2c3d4e5f";
const REFRESH_TOKEN = "current-refresh-token";
const NOW = new Date("2026-09-08T12:00:00.000Z");
const CREATED_AT = new Date("2026-09-05T12:00:00.000Z");
const LIFETIME_MS = 7 * 86_400_000;
const SESSION_MAX_LIFETIME_MS = 30 * 86_400_000;
const SESSION_EXPIRES_AT = new Date("2026-10-05T12:00:00.000Z");
const WRITE_LOCK = { mode: "pessimistic_write" };

interface SessionOwnerRow {
	id: string;
	passwordChangedAt: Date | null;
}

function after(date: Date, ms: number): Date {
	return new Date(date.getTime() + ms);
}

function buildRefreshToken(
	overrides: Partial<RefreshToken> = {}
): RefreshToken {
	return Object.assign(new RefreshToken(), {
		id: REFRESH_TOKEN_ID,
		userId: USER_ID,
		tokenHash: hashRefreshToken(REFRESH_TOKEN),
		expiresAt: after(CREATED_AT, LIFETIME_MS),
		sessionExpiresAt: SESSION_EXPIRES_AT,
		rotatedAt: null,
		createdAt: CREATED_AT,
		updatedAt: CREATED_AT,
		...overrides
	});
}

function buildOwner(passwordChangedAt: Date | null = null): SessionOwnerRow {
	return { id: USER_ID, passwordChangedAt };
}

describe("SessionsService", () => {
	let service: SessionsService;
	let manager: {
		transaction: jest.Mock;
		findOneBy: jest.Mock;
		findOne: jest.Mock;
		update: jest.Mock;
		insert: jest.Mock;
		delete: jest.Mock;
	};

	function storeRotation(
		token: RefreshToken | null,
		owner: SessionOwnerRow | null,
		lockedToken: RefreshToken | null = token
	): void {
		manager.findOneBy.mockResolvedValue(token);
		manager.findOne.mockImplementation((target: unknown) =>
			Promise.resolve(target === "User" ? owner : lockedToken)
		);
	}

	beforeEach(async () => {
		jest.useFakeTimers({
			now: NOW,
			doNotFake: ["nextTick", "setImmediate"]
		});
		manager = {
			transaction: jest.fn(),
			findOneBy: jest.fn(),
			findOne: jest.fn(),
			update: jest.fn(),
			insert: jest.fn(),
			delete: jest.fn()
		};
		manager.transaction.mockImplementation(
			(work: (transactionManager: typeof manager) => Promise<unknown>) =>
				work(manager)
		);

		const moduleRef = await Test.createTestingModule({
			providers: [
				SessionsService,
				{
					provide: getRepositoryToken(RefreshToken),
					useValue: { manager }
				},
				{
					provide: sessionsConfig.KEY,
					useValue: {
						refreshTokenLifetimeMs: LIFETIME_MS,
						sessionMaxLifetimeMs: SESSION_MAX_LIFETIME_MS
					}
				}
			]
		}).compile();

		service = moduleRef.get(SessionsService);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	describe("create", () => {
		it("opens a session that ends the maximum session lifetime after the login, with a token of the whole lifetime", async () => {
			const issued = await service.create(USER_ID);

			expect(issued.expiresAt).toEqual(after(NOW, LIFETIME_MS));
			expect(manager.insert).toHaveBeenCalledWith(RefreshToken, {
				userId: USER_ID,
				tokenHash: hashRefreshToken(issued.token),
				expiresAt: after(NOW, LIFETIME_MS),
				sessionExpiresAt: after(NOW, SESSION_MAX_LIFETIME_MS)
			});
		});
	});

	describe("rotate", () => {
		it("marks the token as rotated and issues a replacement with the whole lifetime", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			const rotated = await service.rotate(REFRESH_TOKEN);

			expect(rotated.userId).toBe(USER_ID);
			expect(rotated.replacement.expiresAt).toEqual(
				after(NOW, LIFETIME_MS)
			);
			expect(manager.update).toHaveBeenCalledWith(
				RefreshToken,
				REFRESH_TOKEN_ID,
				{ rotatedAt: NOW }
			);
			expect(manager.insert).toHaveBeenCalledWith(RefreshToken, {
				userId: USER_ID,
				tokenHash: hashRefreshToken(rotated.replacement.token),
				expiresAt: after(NOW, LIFETIME_MS),
				sessionExpiresAt: SESSION_EXPIRES_AT
			});
			expect(manager.delete).not.toHaveBeenCalled();
		});

		describe("absolute session expiration", () => {
			it("gives the replacement the session expiration of the rotated token, not a new one", async () => {
				storeRotation(buildRefreshToken(), buildOwner());

				await service.rotate(REFRESH_TOKEN);

				expect(manager.insert).toHaveBeenCalledWith(
					RefreshToken,
					expect.objectContaining({
						sessionExpiresAt: SESSION_EXPIRES_AT
					})
				);
			});

			it("makes the replacement expire with the session when less than the whole lifetime is left", async () => {
				const sessionExpiresAt = after(NOW, 60_000);
				storeRotation(
					buildRefreshToken({ sessionExpiresAt }),
					buildOwner()
				);

				const rotated = await service.rotate(REFRESH_TOKEN);

				expect(rotated.replacement.expiresAt).toEqual(sessionExpiresAt);
				expect(manager.insert).toHaveBeenCalledWith(
					RefreshToken,
					expect.objectContaining({
						expiresAt: sessionExpiresAt,
						sessionExpiresAt
					})
				);
			});

			it("rotates a token one millisecond before the session ends", async () => {
				storeRotation(
					buildRefreshToken({ sessionExpiresAt: after(NOW, 1) }),
					buildOwner()
				);

				const rotated = await service.rotate(REFRESH_TOKEN);

				expect(rotated.replacement.expiresAt).toEqual(after(NOW, 1));
			});

			it("throws InvalidRefreshTokenError without closing sessions once the session ended, even if the token has not expired", async () => {
				storeRotation(
					buildRefreshToken({ sessionExpiresAt: NOW }),
					buildOwner()
				);

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.update).not.toHaveBeenCalled();
				expect(manager.insert).not.toHaveBeenCalled();
				expect(manager.delete).not.toHaveBeenCalled();
			});
		});

		it("reads the owner of the token without a lock, then locks the user and only after it the token", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			await service.rotate(REFRESH_TOKEN);

			const tokenHash = hashRefreshToken(REFRESH_TOKEN);
			expect(manager.findOneBy).toHaveBeenCalledWith(RefreshToken, {
				tokenHash
			});
			expect(manager.findOne.mock.calls).toEqual([
				["User", { where: { id: USER_ID }, lock: WRITE_LOCK }],
				[RefreshToken, { where: { tokenHash }, lock: WRITE_LOCK }]
			]);
			expect(manager.findOneBy.mock.invocationCallOrder[0]).toBeLessThan(
				manager.findOne.mock.invocationCallOrder[0]
			);
		});

		it("runs every read and write in one transaction", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			await service.rotate(REFRESH_TOKEN);

			expect(manager.transaction).toHaveBeenCalledTimes(1);
		});

		it("throws InvalidRefreshTokenError without locking anything when the token does not exist", async () => {
			storeRotation(null, buildOwner());

			await expect(service.rotate(REFRESH_TOKEN)).rejects.toBeInstanceOf(
				InvalidRefreshTokenError
			);
			expect(manager.findOne).not.toHaveBeenCalled();
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the token disappears while waiting for the user lock", async () => {
			storeRotation(buildRefreshToken(), buildOwner(), null);

			await expect(service.rotate(REFRESH_TOKEN)).rejects.toBeInstanceOf(
				InvalidRefreshTokenError
			);
			expect(manager.update).not.toHaveBeenCalled();
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the owner is no longer active", async () => {
			storeRotation(buildRefreshToken(), null);

			await expect(service.rotate(REFRESH_TOKEN)).rejects.toBeInstanceOf(
				InvalidRefreshTokenError
			);
			expect(manager.update).not.toHaveBeenCalled();
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the token expired", async () => {
			storeRotation(
				buildRefreshToken({ expiresAt: NOW }),
				buildOwner(after(CREATED_AT, 1))
			);

			await expect(service.rotate(REFRESH_TOKEN)).rejects.toBeInstanceOf(
				InvalidRefreshTokenError
			);
			expect(manager.delete).not.toHaveBeenCalled();
		});

		describe("after a password change", () => {
			it("throws InvalidRefreshTokenError and closes only the sessions created until the change for a token created before it", async () => {
				storeRotation(
					buildRefreshToken(),
					buildOwner(after(CREATED_AT, 1))
				);

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(RefreshToken, {
					userId: USER_ID,
					createdAt: LessThanOrEqual(after(CREATED_AT, 1))
				});
				expect(manager.update).not.toHaveBeenCalled();
				expect(manager.insert).not.toHaveBeenCalled();
			});

			it("rejects a token created in the same millisecond as the change", async () => {
				storeRotation(buildRefreshToken(), buildOwner(CREATED_AT));

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(RefreshToken, {
					userId: USER_ID,
					createdAt: LessThanOrEqual(CREATED_AT)
				});
			});

			it("rotates a token created after the change", async () => {
				storeRotation(
					buildRefreshToken(),
					buildOwner(after(CREATED_AT, -1))
				);

				await expect(service.rotate(REFRESH_TOKEN)).resolves.toEqual(
					expect.objectContaining({ userId: USER_ID })
				);
				expect(manager.delete).not.toHaveBeenCalled();
			});

			it("answers InvalidRefreshTokenError, not the grace window conflict, to a token rotated moments ago but created before the change", async () => {
				storeRotation(
					buildRefreshToken({ rotatedAt: after(NOW, -1_000) }),
					buildOwner(after(NOW, -500))
				);

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(RefreshToken, {
					userId: USER_ID,
					createdAt: LessThanOrEqual(after(NOW, -500))
				});
			});
		});

		describe("reuse of a rotated token", () => {
			it("throws RefreshTokenAlreadyRotatedError without closing sessions inside the grace window", async () => {
				storeRotation(
					buildRefreshToken({
						rotatedAt: after(NOW, -REUSE_GRACE_PERIOD_MS)
					}),
					buildOwner()
				);

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(RefreshTokenAlreadyRotatedError);
				expect(manager.delete).not.toHaveBeenCalled();
			});

			it("throws InvalidRefreshTokenError and closes every session of the user after the grace window", async () => {
				storeRotation(
					buildRefreshToken({
						rotatedAt: after(NOW, -REUSE_GRACE_PERIOD_MS - 1)
					}),
					buildOwner()
				);

				await expect(
					service.rotate(REFRESH_TOKEN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(RefreshToken, {
					userId: USER_ID
				});
				expect(manager.insert).not.toHaveBeenCalled();
			});
		});
	});
});
