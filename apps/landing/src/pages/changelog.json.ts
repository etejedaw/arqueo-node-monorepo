import type { APIRoute } from "astro";

import { getReleasesNewestFirst } from "../utils/releases";

export const GET: APIRoute = async () => {
	const releases = await getReleasesNewestFirst();
	const latest = releases.find(release => release.data.version);

	return Response.json({
		latestVersion: latest?.data.version ?? null,
		releases: releases.map(release => ({ id: release.id, ...release.data }))
	});
};
