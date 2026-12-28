import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { LessThan } from "typeorm";

import { RefreshToken } from "../../../src/auth/sessions/entities/refresh-token.entity";
import { Session } from "../../../src/auth/sessions/entities/session.entity";
import { ExpiredSessionsCleanupService } from "../../../src/auth/sessions/expired-sessions-cleanup.service";
import { sessionsConfig } from "../../../src/common/config/auth.config";

const NOW = new Date("2026-01-15T03:00:00.000Z");
const SAFETY_MARGIN_MS = 60_000;
const REFRESH_TOKEN_LIFETIME_MS = 7 * 86_400_000;

describe("ExpiredSessionsCleanupService", () => {
	let service: ExpiredSessionsCleanupService;
	const refreshTokensRepository = { delete: jest.fn() };
	const sessionsRepository = { delete: jest.fn() };

	beforeEach(async () => {
		jest.useFakeTimers().setSystemTime(NOW);
		refreshTokensRepository.delete.mockReset();
		refreshTokensRepository.delete.mockResolvedValue({
			affected: 2,
			raw: []
		});

		const moduleRef = await Test.createTestingModule({
			providers: [
				ExpiredSessionsCleanupService,
				{
					provide: getRepositoryToken(RefreshToken),
					useValue: refreshTokensRepository
				},
				{
					provide: getRepositoryToken(Session),
					useValue: sessionsRepository
				},
				{
					provide: sessionsConfig.KEY,
					useValue: {
						refreshTokenLifetimeMs: REFRESH_TOKEN_LIFETIME_MS
					}
				}
			]
		}).compile();

		service = moduleRef.get(ExpiredSessionsCleanupService);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it("deletes only the refresh tokens that expired more than the safety margin ago", async () => {
		await service.deleteExpiredRefreshTokens();

		expect(refreshTokensRepository.delete).toHaveBeenCalledTimes(1);
		expect(refreshTokensRepository.delete).toHaveBeenCalledWith({
			expiresAt: LessThan(new Date(NOW.getTime() - SAFETY_MARGIN_MS))
		});
	});

	it("deletes the sessions past their end and the ones left unused longer than a refresh token lasts", async () => {
		sessionsRepository.delete.mockResolvedValue({ affected: 1, raw: [] });

		await service.deleteEndedSessions();

		const endedBefore = NOW.getTime() - SAFETY_MARGIN_MS;
		expect(sessionsRepository.delete).toHaveBeenCalledWith([
			{ expiresAt: LessThan(new Date(endedBefore)) },
			{
				lastUsedAt: LessThan(
					new Date(endedBefore - REFRESH_TOKEN_LIFETIME_MS)
				)
			}
		]);
	});

	it("does not fail when the driver does not report the affected rows", async () => {
		refreshTokensRepository.delete.mockResolvedValue({ raw: [] });

		await expect(
			service.deleteExpiredRefreshTokens()
		).resolves.toBeUndefined();
	});
});
