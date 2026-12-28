import publicUrlConfig from "../../../src/common/config/public-url.config";

describe("publicUrlConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("points to the development frontend by default", () => {
		expect(publicUrlConfig()).toEqual({
			origin: "http://localhost:4200",
			mcpUrl: "http://localhost:4200/api/mcp"
		});
	});

	it("builds the MCP URL from the public origin", () => {
		process.env.PUBLIC_URL = "https://arqueo.example.com";

		expect(publicUrlConfig().mcpUrl).toBe(
			"https://arqueo.example.com/api/mcp"
		);
	});

	it.each([
		"",
		"arqueo.example.com",
		"ftp://arqueo.example.com",
		"https://arqueo.example.com/",
		"https://arqueo.example.com/app"
	])("rejects %j", value => {
		process.env.PUBLIC_URL = value;

		expect(() => publicUrlConfig()).toThrow(
			"Invalid public URL env config"
		);
	});

	it("requires https in production", () => {
		process.env.NODE_ENV = "prod";
		process.env.PUBLIC_URL = "http://arqueo.example.com";

		expect(() => publicUrlConfig()).toThrow("must use https");
	});

	it("does not stop an installation that has not set it yet", () => {
		process.env.NODE_ENV = "prod";

		expect(() => publicUrlConfig()).not.toThrow();
	});
});
