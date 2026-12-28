import {
	Inject,
	Injectable,
	Logger,
	OnApplicationBootstrap
} from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { Interval } from "@nestjs/schedule";

import releasesConfig from "../common/config/releases.config";
import { GithubService } from "./github/github.service";
import { isNewerVersion } from "./helpers/is-newer-version.helper";
import { UPDATE_CHECK_INTERVAL_MS } from "./releases.constants";
import { ReleasesService } from "./releases.service";

@Injectable()
export class UpdatesService implements OnApplicationBootstrap {
	private readonly logger = new Logger(UpdatesService.name);
	private latestVersion: string | null = null;

	constructor(
		@Inject(releasesConfig.KEY)
		private readonly config: ConfigType<typeof releasesConfig>,
		private readonly releasesService: ReleasesService,
		private readonly githubService: GithubService
	) {}

	onApplicationBootstrap(): void {
		void this.checkLatestVersion();
	}

	@Interval(UPDATE_CHECK_INTERVAL_MS)
	async checkLatestVersion(): Promise<void> {
		if (!this.config.checksForUpdates) return;

		try {
			this.latestVersion = await this.githubService.findLatestVersion();
		} catch (error) {
			this.logger.warn(
				`Could not check for a new version: ${String(error)}`
			);
		}
	}

	availableVersion(): string | null {
		const installedVersion = this.releasesService.installedVersion();
		if (!this.latestVersion || !installedVersion) return null;

		return isNewerVersion(this.latestVersion, installedVersion)
			? this.latestVersion
			: null;
	}
}
