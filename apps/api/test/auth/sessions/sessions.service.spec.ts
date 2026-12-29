import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { type EntityManager, LessThan, MoreThan, Not } from "typeorm";

import { RefreshToken } from "../../../src/auth/sessions/entities/refresh-token.entity";
import { Session } from "../../../src/auth/sessions/entities/session.entity";
import { hashRefreshToken } from "../../../src/auth/sessions/helpers/refresh-token.helper";
import { REUSE_GRACE_PERIOD_MS } from "../../../src/auth/sessions/sessions.constants";
import {
	InvalidRefreshTokenError,
	RefreshTokenAlreadyRotatedError,
	SessionNotFoundError
} from "../../../src/auth/sessions/sessions.errors";
import { SessionsService } from "../../../src/auth/sessions/sessions.service";
import { sessionsConfig } from "../../../src/common/config/auth.config";
import { SecurityLogService } from "../../../src/security-log/security-log.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const REFRESH_TOKEN_ID = "8d2b6f4e-1c3a-4e5b-9f7d-0a1b2c3d4e5f";
const SESSION_ID = "6a0d5c0e-7f52-4b8e-9d0b-3f3c0e9a1b22";
const USER_AGENT = "Mozilla/5.0 (Macintosh) Firefox/140.0";
const ORIGIN = { ip: "203.0.113.10", userAgent: USER_AGENT };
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

function buildSession(overrides: Partial<Session> = {}): Session {
	return Object.assign(new Session(), {
		id: SESSION_ID,
		userId: USER_ID,
		userAgent: null,
		lastUsedAt: CREATED_AT,
		authenticatedAt: CREATED_AT,
		expiresAt: SESSION_EXPIRES_AT,
		createdAt: CREATED_AT,
		updatedAt: CREATED_AT,
		...overrides
	});
}

function buildRefreshToken(
	overrides: Partial<RefreshToken> = {}
): RefreshToken {
	return Object.assign(new RefreshToken(), {
		id: REFRESH_TOKEN_ID,
		sessionId: SESSION_ID,
		session: buildSession(),
		tokenHash: hashRefreshToken(REFRESH_TOKEN),
		expiresAt: after(CREATED_AT, LIFETIME_MS),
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
	let securityLogService: { record: jest.Mock };
	let sessionsRepository: {
		findOneBy: jest.Mock;
		find: jest.Mock;
	};
	let manager: {
		transaction: jest.Mock;
		create: jest.Mock;
		save: jest.Mock;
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
		manager.findOne.mockImplementation(
			(target: unknown, { lock }: { lock?: object }) => {
				if (target === "User") return Promise.resolve(owner);
				if (target === Session)
					return Promise.resolve(token?.session ?? null);
				return Promise.resolve(lock ? lockedToken : token);
			}
		);
	}

	beforeEach(async () => {
		jest.useFakeTimers({
			now: NOW,
			doNotFake: ["nextTick", "setImmediate"]
		});
		securityLogService = { record: jest.fn() };
		manager = {
			transaction: jest.fn(),
			create: jest.fn((_entity: unknown, values: Partial<Session>) =>
				buildSession(values)
			),
			save: jest.fn((session: Session) => Promise.resolve(session)),
			findOne: jest.fn(),
			update: jest.fn(),
			insert: jest.fn(),
			delete: jest.fn()
		};
		manager.transaction.mockImplementation(
			(work: (transactionManager: typeof manager) => Promise<unknown>) =>
				work(manager)
		);

		sessionsRepository = {
			findOneBy: jest.fn(),
			find: jest.fn()
		};

		const moduleRef = await Test.createTestingModule({
			providers: [
				SessionsService,
				{ provide: SecurityLogService, useValue: securityLogService },
				{
					provide: getRepositoryToken(RefreshToken),
					useValue: { manager }
				},
				{
					provide: getRepositoryToken(Session),
					useValue: { ...sessionsRepository, manager }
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
			const issued = await service.create(USER_ID, ORIGIN);

			expect(issued.expiresAt).toEqual(after(NOW, LIFETIME_MS));
			expect(issued.sessionId).toBe(SESSION_ID);
			expect(manager.create).toHaveBeenCalledWith(Session, {
				userId: USER_ID,
				userAgent: USER_AGENT,
				lastUsedAt: NOW,
				expiresAt: after(NOW, SESSION_MAX_LIFETIME_MS)
			});
			expect(manager.insert).toHaveBeenCalledWith(RefreshToken, {
				sessionId: SESSION_ID,
				tokenHash: hashRefreshToken(issued.token),
				expiresAt: after(NOW, LIFETIME_MS)
			});
		});
	});

	describe("rotate", () => {
		it("marks the token as rotated and issues a replacement with the whole lifetime", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			const rotated = await service.rotate(REFRESH_TOKEN, ORIGIN);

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
				sessionId: SESSION_ID,
				tokenHash: hashRefreshToken(rotated.replacement.token),
				expiresAt: after(NOW, LIFETIME_MS)
			});
			expect(manager.update).toHaveBeenCalledWith(Session, SESSION_ID, {
				lastUsedAt: NOW,
				userAgent: USER_AGENT
			});
			expect(manager.delete).not.toHaveBeenCalled();
		});

		describe("absolute session expiration", () => {
			it("makes the replacement expire with the session when less than the whole lifetime is left", async () => {
				const sessionExpiresAt = after(NOW, 60_000);
				storeRotation(
					buildRefreshToken({
						session: buildSession({ expiresAt: sessionExpiresAt })
					}),
					buildOwner()
				);

				const rotated = await service.rotate(REFRESH_TOKEN, ORIGIN);

				expect(rotated.replacement.expiresAt).toEqual(sessionExpiresAt);
				expect(manager.insert).toHaveBeenCalledWith(
					RefreshToken,
					expect.objectContaining({
						expiresAt: sessionExpiresAt
					})
				);
			});

			it("rotates a token one millisecond before the session ends", async () => {
				storeRotation(
					buildRefreshToken({
						session: buildSession({ expiresAt: after(NOW, 1) })
					}),
					buildOwner()
				);

				const rotated = await service.rotate(REFRESH_TOKEN, ORIGIN);

				expect(rotated.replacement.expiresAt).toEqual(after(NOW, 1));
			});

			it("throws InvalidRefreshTokenError without closing sessions once the session ended, even if the token has not expired", async () => {
				storeRotation(
					buildRefreshToken({
						session: buildSession({ expiresAt: NOW })
					}),
					buildOwner()
				);

				await expect(
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.update).not.toHaveBeenCalled();
				expect(manager.insert).not.toHaveBeenCalled();
				expect(manager.delete).not.toHaveBeenCalled();
			});
		});

		it("reads the owner of the token without a lock, then locks the user, the session and the token, in that order", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			await service.rotate(REFRESH_TOKEN, ORIGIN);

			const tokenHash = hashRefreshToken(REFRESH_TOKEN);
			expect(manager.findOne.mock.calls).toEqual([
				[
					RefreshToken,
					{ where: { tokenHash }, relations: { session: true } }
				],
				["User", { where: { id: USER_ID }, lock: WRITE_LOCK }],
				[Session, { where: { id: SESSION_ID }, lock: WRITE_LOCK }],
				[RefreshToken, { where: { tokenHash }, lock: WRITE_LOCK }]
			]);
		});

		it("runs every read and write in one transaction", async () => {
			storeRotation(buildRefreshToken(), buildOwner());

			await service.rotate(REFRESH_TOKEN, ORIGIN);

			expect(manager.transaction).toHaveBeenCalledTimes(1);
		});

		it("throws InvalidRefreshTokenError without locking anything when the token does not exist", async () => {
			storeRotation(null, buildOwner());

			await expect(
				service.rotate(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(manager.findOne).toHaveBeenCalledTimes(1);
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the token disappears while waiting for the user lock", async () => {
			storeRotation(buildRefreshToken(), buildOwner(), null);

			await expect(
				service.rotate(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(manager.update).not.toHaveBeenCalled();
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the owner is no longer active", async () => {
			storeRotation(buildRefreshToken(), null);

			await expect(
				service.rotate(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(manager.update).not.toHaveBeenCalled();
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws InvalidRefreshTokenError without closing sessions when the token expired", async () => {
			storeRotation(
				buildRefreshToken({ expiresAt: NOW }),
				buildOwner(after(CREATED_AT, 1))
			);

			await expect(
				service.rotate(REFRESH_TOKEN, ORIGIN)
			).rejects.toBeInstanceOf(InvalidRefreshTokenError);
			expect(manager.delete).not.toHaveBeenCalled();
		});

		describe("after a password change", () => {
			it("throws InvalidRefreshTokenError and closes only the sessions authenticated before the change for a token of one of them", async () => {
				storeRotation(
					buildRefreshToken(),
					buildOwner(after(CREATED_AT, 1))
				);

				await expect(
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(Session, {
					userId: USER_ID,
					authenticatedAt: LessThan(after(CREATED_AT, 1))
				});
				expect(manager.update).not.toHaveBeenCalled();
				expect(manager.insert).not.toHaveBeenCalled();
			});

			it("rotates a token of the session that made the change", async () => {
				storeRotation(buildRefreshToken(), buildOwner(CREATED_AT));

				await expect(
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).resolves.toEqual(
					expect.objectContaining({ userId: USER_ID })
				);
				expect(manager.delete).not.toHaveBeenCalled();
			});

			it("rotates a token of a session opened after the change", async () => {
				storeRotation(
					buildRefreshToken(),
					buildOwner(after(CREATED_AT, -1))
				);

				await expect(
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).resolves.toEqual(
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
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(Session, {
					userId: USER_ID,
					authenticatedAt: LessThan(after(NOW, -500))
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
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).rejects.toBeInstanceOf(RefreshTokenAlreadyRotatedError);
				expect(manager.delete).not.toHaveBeenCalled();
				expect(securityLogService.record).not.toHaveBeenCalled();
			});

			it("throws InvalidRefreshTokenError and closes every session of the user after the grace window", async () => {
				storeRotation(
					buildRefreshToken({
						rotatedAt: after(NOW, -REUSE_GRACE_PERIOD_MS - 1)
					}),
					buildOwner()
				);

				await expect(
					service.rotate(REFRESH_TOKEN, ORIGIN)
				).rejects.toBeInstanceOf(InvalidRefreshTokenError);
				expect(manager.delete).toHaveBeenCalledWith(Session, {
					userId: USER_ID
				});
				expect(manager.insert).not.toHaveBeenCalled();
				expect(securityLogService.record).toHaveBeenCalledWith(
					manager,
					{
						type: "refresh_token_reused",
						userId: USER_ID,
						actorId: null,
						origin: ORIGIN
					}
				);
			});
		});
	});

	describe("isOpen", () => {
		it.each([
			["open", buildSession(), null, true],
			["that does not exist", null, null, false],
			["past its end", buildSession({ expiresAt: NOW }), null, false],
			[
				"authenticated before the password changed",
				buildSession(),
				after(CREATED_AT, 1),
				false
			],
			["that made the password change", buildSession(), CREATED_AT, true]
		])(
			"tells whether a session %s can still be used",
			async (_name, session, passwordChangedAt, expected) => {
				sessionsRepository.findOneBy.mockResolvedValue(session);

				await expect(
					service.isOpen(SESSION_ID, buildOwner(passwordChangedAt))
				).resolves.toBe(expected);
				expect(sessionsRepository.findOneBy).toHaveBeenCalledWith({
					id: SESSION_ID,
					userId: USER_ID
				});
			}
		);
	});

	describe("findOpen", () => {
		it("lists the sessions still usable, the current one first", async () => {
			const other = buildSession({ id: "other", lastUsedAt: NOW });
			sessionsRepository.find.mockResolvedValue([other, buildSession()]);

			const listed = await service.findOpen(USER_ID, SESSION_ID);

			expect(listed.map(({ id, isCurrent }) => [id, isCurrent])).toEqual([
				[SESSION_ID, true],
				["other", false]
			]);
			expect(sessionsRepository.find).toHaveBeenCalledWith({
				where: {
					userId: USER_ID,
					expiresAt: MoreThan(NOW),
					lastUsedAt: MoreThan(after(NOW, -LIFETIME_MS))
				},
				order: { lastUsedAt: "DESC", id: "ASC" }
			});
		});
	});

	describe("close", () => {
		it("locks the owner before closing the session, only if it is theirs, and logs it in the same transaction", async () => {
			manager.delete.mockResolvedValue({ affected: 1 });

			await service.close(USER_ID, SESSION_ID, ORIGIN);

			expect(manager.transaction).toHaveBeenCalledTimes(1);
			expect(manager.delete).toHaveBeenCalledWith(Session, {
				id: SESSION_ID,
				userId: USER_ID
			});
			expect(manager.findOne.mock.invocationCallOrder[0]).toBeLessThan(
				manager.delete.mock.invocationCallOrder[0]
			);
			expect(securityLogService.record).toHaveBeenCalledWith(manager, {
				type: "session_closed",
				userId: USER_ID,
				actorId: USER_ID,
				origin: ORIGIN
			});
		});

		it("throws SessionNotFoundError without logging when nothing was closed", async () => {
			manager.delete.mockResolvedValue({ affected: 0 });

			await expect(
				service.close(USER_ID, SESSION_ID, ORIGIN)
			).rejects.toBeInstanceOf(SessionNotFoundError);
			expect(securityLogService.record).not.toHaveBeenCalled();
		});
	});

	describe("closeOthers", () => {
		it("logs nothing when there was no other session", async () => {
			manager.delete.mockResolvedValue({ affected: 0 });

			await service.closeOthers(USER_ID, SESSION_ID, ORIGIN);

			expect(securityLogService.record).not.toHaveBeenCalled();
		});
	});

	describe("keepOnlyAfterPasswordChange", () => {
		it("throws SessionNotFoundError without closing the others when the current session was closed meanwhile", async () => {
			manager.update.mockResolvedValue({ affected: 0 });

			await expect(
				service.keepOnlyAfterPasswordChange(
					manager as unknown as EntityManager,
					USER_ID,
					SESSION_ID
				)
			).rejects.toBeInstanceOf(SessionNotFoundError);
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("closes every other session of the user", async () => {
			manager.update.mockResolvedValue({ affected: 1 });

			await service.keepOnlyAfterPasswordChange(
				manager as unknown as EntityManager,
				USER_ID,
				SESSION_ID
			);

			expect(manager.delete).toHaveBeenCalledWith(Session, {
				userId: USER_ID,
				id: Not(SESSION_ID)
			});
		});
	});
});
