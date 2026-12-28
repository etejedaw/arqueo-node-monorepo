import { Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";

import releasesConfig from "../../src/common/config/releases.config";
import { GithubRequestError } from "../../src/releases/github/github.errors";
import { GithubService } from "../../src/releases/github/github.service";
import { ReleasesService } from "../../src/releases/releases.service";
import { UpdatesService } from "../../src/releases/updates.service";

describe("UpdatesService", () => {
	const githubService = { findLatestVersion: jest.fn() };
	const releasesService = { installedVersion: jest.fn() };

	beforeEach(() => {
		githubService.findLatestVersion.mockReset().mockResolvedValue("1.2.0");
		releasesService.installedVersion.mockReset().mockReturnValue("1.1.0");
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	async function createService(
		checksForUpdates = true
	): Promise<UpdatesService> {
		const moduleRef = await Test.createTestingModule({
			providers: [
				UpdatesService,
				{
					provide: releasesConfig.KEY,
					useValue: { path: "", checksForUpdates }
				},
				{ provide: GithubService, useValue: githubService },
				{ provide: ReleasesService, useValue: releasesService }
			]
		}).compile();

		return moduleRef.get(UpdatesService);
	}

	it("knows nothing until it checks", async () => {
		const service = await createService();

		expect(service.availableVersion()).toBeNull();
	});

	it("offers a newer version", async () => {
		const service = await createService();

		await service.checkLatestVersion();

		expect(service.availableVersion()).toBe("1.2.0");
	});

	it.each(["1.1.0", "1.1.3", "1.0.0"])(
		"offers nothing when the latest version is %s",
		async latest => {
			githubService.findLatestVersion.mockResolvedValue(latest);
			const service = await createService();

			await service.checkLatestVersion();

			expect(service.availableVersion()).toBeNull();
		}
	);

	it("offers nothing when the installed version is unknown", async () => {
		releasesService.installedVersion.mockReturnValue(null);
		const service = await createService();

		await service.checkLatestVersion();

		expect(service.availableVersion()).toBeNull();
	});

	it("checks when the app starts", async () => {
		const service = await createService();

		service.onApplicationBootstrap();

		expect(githubService.findLatestVersion).toHaveBeenCalledTimes(1);
	});

	it("never asks when the check is off", async () => {
		const service = await createService(false);

		service.onApplicationBootstrap();
		await service.checkLatestVersion();

		expect(githubService.findLatestVersion).not.toHaveBeenCalled();
		expect(service.availableVersion()).toBeNull();
	});

	it("keeps the last known version and logs when a check fails", async () => {
		const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
		const service = await createService();
		await service.checkLatestVersion();
		githubService.findLatestVersion.mockRejectedValue(
			new GithubRequestError("status 503")
		);

		await service.checkLatestVersion();

		expect(service.availableVersion()).toBe("1.2.0");
		expect(warn).toHaveBeenCalledWith(
			expect.stringContaining("status 503")
		);
	});
});
