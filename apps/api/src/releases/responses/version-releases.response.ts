import { Expose, Type } from "class-transformer";

import { ReleaseResponse } from "./release.response";

export class VersionReleasesResponse {
	@Expose() readonly version: string;

	@Expose()
	@Type(() => ReleaseResponse)
	readonly releases: ReleaseResponse[];
}
