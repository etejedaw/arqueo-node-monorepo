import { join, relative } from "node:path";

import webConfig from "../../../src/common/config/web.config";
import { createWebBuild, removeWebBuild } from "../../helpers/web-build.helper";

describe("webConfig", () => {
	const originalEnv = process.env;
	let buildPath: string;

	beforeAll(() => {
		buildPath = createWebBuild();
	});

	afterAll(() => {
		removeWebBuild(buildPath);
	});

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("serves no frontend when WEB_DIST_PATH is not set", () => {
		expect(webConfig()).toEqual([]);
	});

	it.each(["", "   "])(
		"serves no frontend when WEB_DIST_PATH is %j",
		value => {
			process.env.WEB_DIST_PATH = value;

			expect(webConfig()).toEqual([]);
		}
	);

	it("serves the build outside the API routes", () => {
		process.env.WEB_DIST_PATH = buildPath;

		expect(webConfig()).toEqual([
			expect.objectContaining({
				rootPath: buildPath,
				exclude: ["/api/{*path}", "/.well-known/{*path}"]
			})
		]);
	});

	it("resolves a relative WEB_DIST_PATH from the working directory", () => {
		process.env.WEB_DIST_PATH = relative(process.cwd(), buildPath);

		expect(webConfig()[0]?.rootPath).toBe(buildPath);
	});

	it("sets the cache header from the file path relative to the build", () => {
		process.env.WEB_DIST_PATH = buildPath;
		const setHeader = jest.fn();
		const setHeaders = webConfig()[0]?.serveStaticOptions?.setHeaders;

		setHeaders?.(
			{ setHeader },
			join(buildPath, "main-ABCD1234.js"),
			undefined
		);

		expect(setHeader).toHaveBeenCalledWith(
			"Cache-Control",
			"public, max-age=31536000, immutable"
		);
	});

	it("throws when WEB_DIST_PATH has no index.html", () => {
		process.env.WEB_DIST_PATH = join(buildPath, "fonts");

		expect(() => webConfig()).toThrow(/WEB_DIST_PATH/);
	});
});
