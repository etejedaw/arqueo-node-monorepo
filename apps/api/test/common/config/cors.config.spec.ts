import corsConfig from "../../../src/common/config/cors.config";

describe("corsConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it.each([undefined, "", "  , "])(
		"allows no cross origin when CORS_ORIGINS is %j",
		value => {
			if (value !== undefined) process.env.CORS_ORIGINS = value;

			expect(corsConfig().origin).toBe(false);
		}
	);

	it("allows only the origins listed in CORS_ORIGINS", () => {
		process.env.CORS_ORIGINS = "https://a.example, https://b.example";

		expect(corsConfig().origin).toEqual([
			"https://a.example",
			"https://b.example"
		]);
	});

	it("enables credentials by default and lets CORS_CREDENTIALS turn them off", () => {
		expect(corsConfig().credentials).toBe(true);

		process.env.CORS_CREDENTIALS = "false";

		expect(corsConfig().credentials).toBe(false);
	});
});
