import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { ReleasesService } from "../../src/releases/releases.service";
import {
	createReleasesFolder,
	release,
	removeReleasesFolder
} from "../helpers/releases.helper";

describe("ReleasesService", () => {
	let path: string;

	afterEach(() => {
		removeReleasesFolder(path);
	});

	function createService(): ReleasesService {
		return new ReleasesService({ path, checksForUpdates: false });
	}

	it("reads the entries of the folder grouped by version", () => {
		const launch = release({
			date: "2026-12-28",
			version: "1.0.0",
			title: "Arqueo 1.0: tus cuentas, en tu servidor"
		});
		const feature = release({ date: "2026-12-11" });
		path = createReleasesFolder([feature, launch]);

		const service = createService();

		expect(service.findVersions()).toEqual([
			{ version: "1.0.0", releases: [launch, feature] }
		]);
		expect(service.installedVersion()).toBe("1.0.0");
	});

	it("has no installed version when no entry has one", () => {
		path = createReleasesFolder([release()]);

		expect(createService().installedVersion()).toBeNull();
	});

	it("ignores files that are not entries", () => {
		path = createReleasesFolder([release({ version: "1.0.0" })]);
		writeFileSync(join(path, ".DS_Store"), "x");

		expect(createService().findVersions()).toHaveLength(1);
	});

	it("fails when an entry has no frontmatter", () => {
		path = createReleasesFolder([]);
		writeFileSync(join(path, "broken.md"), "# Hello");

		expect(createService).toThrow(/broken\.md/);
	});
});
