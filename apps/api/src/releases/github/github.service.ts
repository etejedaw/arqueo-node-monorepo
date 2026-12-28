import { Injectable } from "@nestjs/common";

import {
	GITHUB_TIMEOUT_MS,
	LATEST_RELEASE_URL,
	VERSION_TAG
} from "./github.constants";
import { GithubRequestError } from "./github.errors";

@Injectable()
export class GithubService {
	async findLatestVersion(): Promise<string> {
		const tag = await this.fetchLatestTag();
		const version = VERSION_TAG.exec(tag)?.[1];
		if (!version)
			throw new GithubRequestError(
				`unexpected tag ${JSON.stringify(tag)}`
			);

		return version;
	}

	private async fetchLatestTag(): Promise<string> {
		try {
			const response = await fetch(LATEST_RELEASE_URL, {
				headers: {
					Accept: "application/vnd.github+json",
					"User-Agent": "arqueo"
				},
				signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS)
			});
			if (!response.ok)
				throw new Error(`status ${response.status.toString()}`);

			const body = (await response.json()) as { tag_name?: unknown };
			return String(body.tag_name);
		} catch (error) {
			throw new GithubRequestError(
				error instanceof Error ? error.message : String(error)
			);
		}
	}
}
