import { type CollectionEntry, getCollection } from "astro:content";

export type Release = CollectionEntry<"releases">;

export interface VersionGroup {
	version: string | null;
	releases: Release[];
}

export async function getReleasesNewestFirst(): Promise<Release[]> {
	const releases = await getCollection("releases");
	return releases.sort(
		(a, b) =>
			b.data.date.localeCompare(a.data.date) ||
			b.data.order - a.data.order
	);
}

export function groupByVersion(newestFirst: Release[]): VersionGroup[] {
	const groups: VersionGroup[] = [];
	for (const release of newestFirst) {
		const { version } = release.data;
		if (version || groups.length === 0) {
			groups.push({ version: version ?? null, releases: [] });
		}
		groups[groups.length - 1].releases.push(release);
	}
	return groups;
}

export function formatDate(isoDate: string): string {
	return new Intl.DateTimeFormat("es-CL", {
		day: "numeric",
		month: "long",
		year: "numeric",
		timeZone: "UTC"
	}).format(new Date(`${isoDate}T00:00:00Z`));
}
