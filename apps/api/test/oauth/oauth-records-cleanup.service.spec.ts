import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { LessThan } from "typeorm";

import { OauthRecord } from "../../src/oauth/entities/oauth-record.entity";
import { OauthRecordsCleanupService } from "../../src/oauth/oauth-records-cleanup.service";

const NOW = new Date("2026-01-15T03:00:00.000Z");
const SAFETY_MARGIN_MS = 60_000;

describe("OauthRecordsCleanupService", () => {
	afterEach(() => {
		jest.useRealTimers();
	});

	it("deletes only the records that expired more than the safety margin ago", async () => {
		jest.useFakeTimers().setSystemTime(NOW);
		const recordsRepository = {
			delete: jest.fn().mockResolvedValue({ affected: 2, raw: [] })
		};
		const moduleRef = await Test.createTestingModule({
			providers: [
				OauthRecordsCleanupService,
				{
					provide: getRepositoryToken(OauthRecord),
					useValue: recordsRepository
				}
			]
		}).compile();

		await moduleRef.get(OauthRecordsCleanupService).deleteExpiredRecords();

		expect(recordsRepository.delete).toHaveBeenCalledTimes(1);
		expect(recordsRepository.delete).toHaveBeenCalledWith({
			expiresAt: LessThan(new Date(NOW.getTime() - SAFETY_MARGIN_MS))
		});
	});
});
