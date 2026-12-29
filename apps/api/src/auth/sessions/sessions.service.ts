import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, LessThan, MoreThan, Not, Repository } from "typeorm";

import type { ClientOrigin } from "../../common/client-origin/client-origin.interface";
import { sessionsConfig } from "../../common/config/auth.config";
import { SecurityLogService } from "../../security-log/security-log.service";
import type { SecurityEventType } from "../../security-log/types/security-event-type.type";
import { RefreshToken } from "./entities/refresh-token.entity";
import { Session } from "./entities/session.entity";
import {
	generateRefreshToken,
	hashRefreshToken,
	isAuthenticatedBeforePasswordChange,
	isExpired,
	isWithinReuseGracePeriod,
	refreshTokenExpiresAt,
	sessionExpiresAt
} from "./helpers/refresh-token.helper";
import { IssuedRefreshToken } from "./interfaces/issued-refresh-token.interface";
import { ListedSession } from "./interfaces/listed-session.interface";
import { RotatedRefreshToken } from "./interfaces/rotated-refresh-token.interface";
import { SessionOwner } from "./interfaces/session-owner.interface";
import { UserSessions } from "./interfaces/user-sessions.interface";
import { SESSION_OWNER_ENTITY } from "./sessions.constants";
import {
	InvalidRefreshTokenError,
	RefreshTokenAlreadyRotatedError,
	SessionNotFoundError
} from "./sessions.errors";

@Injectable()
export class SessionsService {
	private readonly writeLock = { mode: "pessimistic_write" } as const;

	constructor(
		@InjectRepository(RefreshToken)
		private readonly refreshTokensRepository: Repository<RefreshToken>,
		@InjectRepository(Session)
		private readonly sessionsRepository: Repository<Session>,
		@Inject(sessionsConfig.KEY)
		private readonly config: ConfigType<typeof sessionsConfig>,
		private readonly securityLogService: SecurityLogService
	) {}

	async create(
		userId: string,
		origin: ClientOrigin
	): Promise<IssuedRefreshToken> {
		const now = new Date();

		return await this.sessionsRepository.manager.transaction(
			async manager => {
				const session = await manager.save(
					manager.create(Session, {
						userId,
						userAgent: origin.userAgent,
						lastUsedAt: now,
						expiresAt: sessionExpiresAt(
							now,
							this.config.sessionMaxLifetimeMs
						)
					})
				);
				const refreshToken = await this.issueRefreshToken(
					manager,
					session,
					now
				);
				await this.recordOwn(
					manager,
					"login_succeeded",
					userId,
					origin
				);

				return refreshToken;
			}
		);
	}

	async findOwnerId(token: string): Promise<string | null> {
		const refreshToken = await this.refreshTokensRepository.findOne({
			where: { tokenHash: hashRefreshToken(token) },
			relations: { session: true }
		});

		return refreshToken?.session.userId ?? null;
	}

	async isOpen(id: string, owner: SessionOwner): Promise<boolean> {
		const session = await this.sessionsRepository.findOneBy({
			id,
			userId: owner.id
		});

		return (
			session !== null &&
			!isExpired(session.expiresAt, new Date()) &&
			!isAuthenticatedBeforePasswordChange(
				session.authenticatedAt,
				owner.passwordChangedAt
			)
		);
	}

	async findOpen(
		userId: string,
		currentSessionId: string
	): Promise<ListedSession[]> {
		const now = new Date();
		const sessions = await this.sessionsRepository.find({
			where: {
				userId,
				expiresAt: MoreThan(now),
				lastUsedAt: MoreThan(
					new Date(now.getTime() - this.config.refreshTokenLifetimeMs)
				)
			},
			order: { lastUsedAt: "DESC", id: "ASC" }
		});

		return sessions
			.map(({ id, userAgent, createdAt, lastUsedAt }) => ({
				id,
				userAgent,
				createdAt,
				lastUsedAt,
				isCurrent: id === currentSessionId
			}))
			.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
	}

	async close(
		userId: string,
		id: string,
		origin: ClientOrigin
	): Promise<void> {
		const closed = await this.closeLocked(
			{ userId, id },
			"session_closed",
			origin
		);
		if (!closed) throw new SessionNotFoundError(id);
	}

	async closeOthers(
		userId: string,
		currentSessionId: string,
		origin: ClientOrigin
	): Promise<void> {
		await this.closeLocked(
			{ userId, id: Not(currentSessionId) },
			"other_sessions_closed",
			origin
		);
	}

	async closeAll(userId: string, origin: ClientOrigin): Promise<void> {
		await this.closeLocked({ userId }, "all_sessions_closed", origin);
	}

	async keepOnlyAfterPasswordChange(
		manager: EntityManager,
		userId: string,
		currentSessionId: string
	): Promise<void> {
		const { affected } = await manager.update(
			Session,
			{ id: currentSessionId, userId },
			{ authenticatedAt: () => "CURRENT_TIMESTAMP" }
		);
		if (!affected) throw new SessionNotFoundError(currentSessionId);

		await manager.delete(Session, { userId, id: Not(currentSessionId) });
	}

	async rotate(
		token: string,
		origin: ClientOrigin
	): Promise<RotatedRefreshToken> {
		const tokenHash = hashRefreshToken(token);
		const now = new Date();

		const rotated = await this.refreshTokensRepository.manager.transaction(
			async manager =>
				await this.rotateLocked(manager, tokenHash, origin, now)
		);
		if (!rotated) throw new InvalidRefreshTokenError();

		return rotated;
	}

	async revoke(token: string): Promise<void> {
		const refreshToken = await this.refreshTokensRepository.findOneBy({
			tokenHash: hashRefreshToken(token)
		});
		if (refreshToken)
			await this.sessionsRepository.delete(refreshToken.sessionId);
	}

	private async closeLocked(
		sessions: UserSessions,
		type: SecurityEventType,
		origin: ClientOrigin
	): Promise<boolean> {
		return await this.sessionsRepository.manager.transaction(
			async manager => {
				await this.lockOwner(manager, sessions.userId);
				const { affected } = await manager.delete(Session, sessions);
				if (!affected) return false;

				await this.recordOwn(manager, type, sessions.userId, origin);

				return true;
			}
		);
	}

	private async recordOwn(
		manager: EntityManager,
		type: SecurityEventType,
		userId: string,
		origin: ClientOrigin
	): Promise<void> {
		await this.securityLogService.record(manager, {
			type,
			userId,
			actorId: userId,
			origin
		});
	}

	private async rotateLocked(
		manager: EntityManager,
		tokenHash: string,
		origin: ClientOrigin,
		now: Date
	): Promise<RotatedRefreshToken | null> {
		const unlockedToken = await manager.findOne(RefreshToken, {
			where: { tokenHash },
			relations: { session: true }
		});
		if (!unlockedToken) return null;

		const owner = await this.lockOwner(
			manager,
			unlockedToken.session.userId
		);
		const session = await manager.findOne(Session, {
			where: { id: unlockedToken.sessionId },
			lock: this.writeLock
		});
		const refreshToken = await manager.findOne(RefreshToken, {
			where: { tokenHash },
			lock: this.writeLock
		});
		if (
			!owner ||
			!session ||
			!refreshToken ||
			isExpired(refreshToken.expiresAt, now) ||
			isExpired(session.expiresAt, now)
		)
			return null;
		const { passwordChangedAt } = owner;
		if (
			passwordChangedAt &&
			isAuthenticatedBeforePasswordChange(
				session.authenticatedAt,
				passwordChangedAt
			)
		)
			return await this.closeSessionsBefore(
				manager,
				owner.id,
				passwordChangedAt
			);
		if (refreshToken.rotatedAt)
			return await this.rejectReuse(
				manager,
				owner.id,
				refreshToken.rotatedAt,
				origin,
				now
			);

		await manager.update(RefreshToken, refreshToken.id, { rotatedAt: now });
		await manager.update(Session, session.id, {
			lastUsedAt: now,
			userAgent: origin.userAgent
		});
		const replacement = await this.issueRefreshToken(manager, session, now);

		return { userId: owner.id, replacement };
	}

	private async rejectReuse(
		manager: EntityManager,
		userId: string,
		rotatedAt: Date,
		origin: ClientOrigin,
		now: Date
	): Promise<null> {
		if (isWithinReuseGracePeriod(rotatedAt, now))
			throw new RefreshTokenAlreadyRotatedError();

		await manager.delete(Session, { userId });
		await this.securityLogService.record(manager, {
			type: "refresh_token_reused",
			userId,
			actorId: null,
			origin
		});

		return null;
	}

	private async lockOwner(
		manager: EntityManager,
		userId: string
	): Promise<SessionOwner | null> {
		return await manager.findOne<SessionOwner>(SESSION_OWNER_ENTITY, {
			where: { id: userId },
			lock: this.writeLock
		});
	}

	private async closeSessionsBefore(
		manager: EntityManager,
		userId: string,
		passwordChangedAt: Date
	): Promise<null> {
		await manager.delete(Session, {
			userId,
			authenticatedAt: LessThan(passwordChangedAt)
		});

		return null;
	}

	private async issueRefreshToken(
		manager: EntityManager,
		session: Session,
		issuedAt: Date
	): Promise<IssuedRefreshToken> {
		const token = generateRefreshToken();
		const expiresAt = refreshTokenExpiresAt(
			issuedAt,
			this.config.refreshTokenLifetimeMs,
			session.expiresAt
		);

		await manager.insert(RefreshToken, {
			sessionId: session.id,
			tokenHash: hashRefreshToken(token),
			expiresAt
		});

		return { sessionId: session.id, token, expiresAt };
	}
}
