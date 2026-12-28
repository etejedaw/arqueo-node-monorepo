import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Release } from "../../src/releases/interfaces/release.interface";

export function release(overrides: Partial<Release> = {}): Release {
	return {
		date: "2026-12-01",
		order: 1,
		tag: "Libro",
		title: "Secciones a tu manera",
		icon: "swap_vert",
		pitch: "Ordena las secciones arrastrándolas.",
		highlights: ["El orden se mantiene en los meses nuevos."],
		...overrides
	};
}

export function createReleasesFolder(releases: Release[]): string {
	const path = mkdtempSync(join(tmpdir(), "arqueo-releases-"));
	releases.forEach((entry, index) => {
		const frontmatter = Object.entries(entry)
			.map(([field, value]) =>
				field === "date" || field === "version"
					? `${field}: ${String(value)}`
					: `${field}: ${JSON.stringify(value)}`
			)
			.join("\n");
		writeFileSync(
			join(path, `${index.toString()}.md`),
			`---\n${frontmatter}\n---\n`
		);
	});

	return path;
}

export function removeReleasesFolder(path: string): void {
	rmSync(path, { recursive: true, force: true });
}
