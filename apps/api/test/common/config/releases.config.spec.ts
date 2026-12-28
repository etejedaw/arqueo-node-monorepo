import { resolve } from "node:path";

import releasesConfig from "../../../src/common/config/releases.config";

describe("releasesConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("reads the entries of the landing and does not check for updates by default", () => {
		expect(releasesConfig()).toEqual({
			path: resolve("../landing/src/content/releases"),
			checksForUpdates: false
		});
	});

	it.each([undefined, "", "true"])(
		"checks for updates in prod when UPDATE_CHECK is %j",
		value => {
			process.env.NODE_ENV = "prod";
			if (value !== undefined) process.env.UPDATE_CHECK = value;

			expect(releasesConfig().checksForUpdates).toBe(true);
		}
	);

	it("can be turned off in prod", () => {
		process.env.NODE_ENV = "prod";
		process.env.UPDATE_CHECK = "false";

		expect(releasesConfig().checksForUpdates).toBe(false);
	});

	it("resolves RELEASES_PATH from the working directory", () => {
		process.env.RELEASES_PATH = "src";

		expect(releasesConfig().path).toBe(resolve("src"));
	});

	it("throws when RELEASES_PATH does not exist", () => {
		process.env.RELEASES_PATH = "missing";

		expect(() => releasesConfig()).toThrow(/RELEASES_PATH/);
	});
});
