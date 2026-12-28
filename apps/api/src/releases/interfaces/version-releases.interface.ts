import type { Release } from "./release.interface";

export interface VersionReleases {
	version: string;
	releases: Release[];
}
