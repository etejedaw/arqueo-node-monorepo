import type { Release } from "../interfaces/release.interface";
import type { VersionReleases } from "../interfaces/version-releases.interface";

export function groupByVersion(releases: Release[]): VersionReleases[] {
	const newestFirst = releases.toSorted(
		(a, b) => b.date.localeCompare(a.date) || b.order - a.order
	);

	const versions: VersionReleases[] = [];
	for (const release of newestFirst) {
		if (release.version)
			versions.push({ version: release.version, releases: [] });
		versions.at(-1)?.releases.push(release);
	}

	return versions;
}
