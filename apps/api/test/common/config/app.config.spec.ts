import appConfig from "../../../src/common/config/app.config";

describe("appConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("trusts no proxy when TRUST_PROXY is not set", () => {
		expect(appConfig().trustProxy).toBe(0);
	});

	it("trusts no proxy when TRUST_PROXY is empty", () => {
		process.env.TRUST_PROXY = "";

		expect(appConfig().trustProxy).toBe(0);
	});

	it("trusts as many proxy hops as TRUST_PROXY says", () => {
		process.env.TRUST_PROXY = "1";

		expect(appConfig().trustProxy).toBe(1);
	});

	it.each(["-1", "1.5", "true", "loopback"])(
		"refuses to start with TRUST_PROXY=%j",
		value => {
			process.env.TRUST_PROXY = value;

			expect(() => appConfig()).toThrow("Invalid app env config");
		}
	);
});
