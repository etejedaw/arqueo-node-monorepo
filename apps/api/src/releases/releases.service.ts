import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { parse } from "yaml";

import releasesConfig from "../common/config/releases.config";
import { groupByVersion } from "./helpers/group-by-version.helper";
import type { Release } from "./interfaces/release.interface";
import type { VersionReleases } from "./interfaces/version-releases.interface";
import { FRONTMATTER } from "./releases.constants";

@Injectable()
export class ReleasesService {
	private readonly versions: VersionReleases[];

	constructor(
		@Inject(releasesConfig.KEY)
		{ path }: ConfigType<typeof releasesConfig>
	) {
		this.versions = groupByVersion(this.readReleases(path));
	}

	findVersions(): VersionReleases[] {
		return this.versions;
	}

	installedVersion(): string | null {
		return this.versions[0]?.version ?? null;
	}

	private readReleases(path: string): Release[] {
		return readdirSync(path)
			.filter(file => file.endsWith(".md"))
			.map(file => {
				const [, frontmatter] =
					FRONTMATTER.exec(readFileSync(join(path, file), "utf8")) ??
					[];
				if (!frontmatter)
					throw new Error(`Release entry ${file} has no frontmatter`);

				return parse(frontmatter) as Release;
			});
	}
}
