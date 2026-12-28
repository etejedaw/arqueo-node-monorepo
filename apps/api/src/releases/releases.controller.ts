import { Controller, Get } from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import type { VersionReleases } from "./interfaces/version-releases.interface";
import { ReleasesService } from "./releases.service";
import { UpdateResponse } from "./responses/update.response";
import { VersionReleasesResponse } from "./responses/version-releases.response";
import { UpdatesService } from "./updates.service";

@Controller("releases")
export class ReleasesController {
	constructor(
		private readonly releasesService: ReleasesService,
		private readonly updatesService: UpdatesService
	) {}

	@Auth()
	@Serialize(VersionReleasesResponse)
	@Get()
	findAll(): VersionReleases[] {
		return this.releasesService.findVersions();
	}

	@Auth("updates:read")
	@Serialize(UpdateResponse)
	@Get("update")
	findUpdate(): UpdateResponse {
		return {
			installedVersion: this.releasesService.installedVersion(),
			availableVersion: this.updatesService.availableVersion()
		};
	}
}
