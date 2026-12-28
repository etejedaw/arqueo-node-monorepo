export interface Release {
	date: string;
	tag: string;
	title: string;
	icon: string;
	pitch: string;
	highlights: string[];
}

export interface VersionReleases {
	version: string;
	releases: Release[];
}

export interface AvailableUpdate {
	installedVersion: string | null;
	availableVersion: string | null;
}
