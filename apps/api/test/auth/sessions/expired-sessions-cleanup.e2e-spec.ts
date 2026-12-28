import { DataSource } from "typeorm";

import { RefreshToken } from "../../../src/auth/sessions/entities/refresh-token.entity";
import { Session } from "../../../src/auth/sessions/entities/session.entity";
import { ExpiredSessionsCleanupService } from "../../../src/auth/sessions/expired-sessions-cleanup.service";
import { hashRefreshToken } from "../../../src/auth/sessions/helpers/refresh-token.helper";
import { testApp, useTestApp } from "../../helpers/app.helper";
import { createUser } from "../../helpers/factories.helper";

const ONE_DAY_MS = 86_400_000;
const JUST_EXPIRED_MS = 30_000;
const SESSION_MAX_LIFETIME_MS = 30 * ONE_DAY_MS;

useTestApp();

describe("ExpiredSessionsCleanupService", () => {
	it("deletes the refresh tokens expired for over a minute and keeps the rest, rotated or not", async () => {
		const user = await createUser();
		const now = Date.now();
		const expired = await insertRefreshToken(user.id, "expired", {
			expiresAt: new Date(now - ONE_DAY_MS)
		});
		const justExpired = await insertRefreshToken(user.id, "just-expired", {
			expiresAt: new Date(now - JUST_EXPIRED_MS)
		});
		const valid = await insertRefreshToken(user.id, "valid", {
			expiresAt: new Date(now + ONE_DAY_MS)
		});
		const rotatedButValid = await insertRefreshToken(
			user.id,
			"rotated-but-valid",
			{
				expiresAt: new Date(now + ONE_DAY_MS),
				rotatedAt: new Date(now - 1_000)
			}
		);

		await testApp()
			.get(ExpiredSessionsCleanupService)
			.deleteExpiredRefreshTokens();

		const remainingIds = (await refreshTokens().find()).map(({ id }) => id);
		expect(remainingIds.sort()).toEqual(
			[valid.id, rotatedButValid.id, justExpired.id].sort()
		);
		expect(remainingIds).not.toContain(expired.id);
	});

	it("deletes the sessions that ended or went unused for longer than a refresh token lasts, with their tokens", async () => {
		const user = await createUser();
		const now = Date.now();
		await insertSession(user.id, { expiresAt: new Date(now - ONE_DAY_MS) });
		await insertSession(user.id, {
			lastUsedAt: new Date(now - 8 * ONE_DAY_MS)
		});
		const inUse = await insertSession(user.id, {
			lastUsedAt: new Date(now - 6 * ONE_DAY_MS)
		});

		await testApp()
			.get(ExpiredSessionsCleanupService)
			.deleteEndedSessions();

		expect((await sessions().find()).map(({ id }) => id)).toEqual([
			inUse.id
		]);
	});
});

function sessions() {
	return testApp().get(DataSource).getRepository(Session);
}

async function insertSession(
	userId: string,
	overrides: Partial<Session> = {}
): Promise<Session> {
	return await sessions().save(
		sessions().create({
			userId,
			lastUsedAt: new Date(),
			expiresAt: new Date(Date.now() + SESSION_MAX_LIFETIME_MS),
			...overrides
		})
	);
}

function refreshTokens() {
	return testApp().get(DataSource).getRepository(RefreshToken);
}

async function insertRefreshToken(
	userId: string,
	label: string,
	overrides: Partial<RefreshToken>
): Promise<RefreshToken> {
	return await refreshTokens().save(
		refreshTokens().create({
			sessionId: (await insertSession(userId)).id,
			tokenHash: hashRefreshToken(label),
			rotatedAt: null,
			...overrides
		})
	);
}
