import type { VersionReleases } from "../../src/releases/interfaces/version-releases.interface";
import { UpdatesService } from "../../src/releases/updates.service";
import { api, testApp, useTestApp } from "../helpers/app.helper";
import { createUserWithSession } from "../helpers/auth.helper";
import { expectError, keysOf } from "../helpers/http.helper";
import {
	createReleasesFolder,
	release,
	removeReleasesFolder
} from "../helpers/releases.helper";

const LAUNCH = release({
	date: "2026-12-28",
	version: "1.0.0",
	title: "Arqueo 1.0"
});
const FEATURE = release({ date: "2026-12-11", title: "Tu mes completo" });
const UPCOMING = release({ date: "2026-12-30", title: "En camino" });

describe("Releases", () => {
	let releasesPath: string;

	beforeAll(() => {
		releasesPath = createReleasesFolder([LAUNCH, FEATURE, UPCOMING]);
		process.env.RELEASES_PATH = releasesPath;
	});

	useTestApp();

	afterEach(() => {
		jest.restoreAllMocks();
	});

	afterAll(() => {
		delete process.env.RELEASES_PATH;
		removeReleasesFolder(releasesPath);
	});

	describe("GET /api/v1/releases", () => {
		it("returns the entries up to the installed version, without the upcoming ones", async () => {
			const { authorization } = await createUserWithSession();

			const response = await api()
				.get("/api/v1/releases")
				.set("Authorization", authorization);

			expect(response.status).toBe(200);
			const versions = response.body as VersionReleases[];
			expect(
				versions.map(({ version, releases }) => [
					version,
					releases.map(({ title }) => title)
				])
			).toEqual([["1.0.0", ["Arqueo 1.0", "Tu mes completo"]]]);
			expect(keysOf(versions[0].releases[0])).toEqual([
				"date",
				"highlights",
				"icon",
				"pitch",
				"tag",
				"title"
			]);
		});

		it("rejects a request without a session", async () => {
			expectError(await api().get("/api/v1/releases"), 401);
		});
	});

	describe("GET /api/v1/releases/update", () => {
		it("tells an admin that there is nothing new", async () => {
			const { authorization } = await createUserWithSession({
				isAdmin: true
			});

			const response = await api()
				.get("/api/v1/releases/update")
				.set("Authorization", authorization);

			expect(response.status).toBe(200);
			expect(response.body).toEqual({
				installedVersion: "1.0.0",
				availableVersion: null
			});
		});

		it("tells an admin which version is available", async () => {
			jest.spyOn(
				testApp().get(UpdatesService, { strict: false }),
				"availableVersion"
			).mockReturnValue("1.1.0");
			const { authorization } = await createUserWithSession({
				isAdmin: true
			});

			const response = await api()
				.get("/api/v1/releases/update")
				.set("Authorization", authorization);

			expect(response.body).toEqual({
				installedVersion: "1.0.0",
				availableVersion: "1.1.0"
			});
		});

		it("rejects a user who does not administer the instance", async () => {
			const { authorization } = await createUserWithSession();

			expectError(
				await api()
					.get("/api/v1/releases/update")
					.set("Authorization", authorization),
				403
			);
		});

		it("rejects a request without a session", async () => {
			expectError(await api().get("/api/v1/releases/update"), 401);
		});
	});
});
