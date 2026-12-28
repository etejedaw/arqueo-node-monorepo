import sectionNoticesConfig from "../../../src/common/config/section-notices.config";

describe("sectionNoticesConfig", () => {
	const originalEnv = process.env;

	afterEach(() => {
		process.env = originalEnv;
	});

	it.each([
		["prod", 300_000],
		["dev", 60_000],
		["", 60_000]
	])("with NODE_ENV %p waits %d ms", (nodeEnv, delayMs) => {
		process.env = { NODE_ENV: nodeEnv };

		expect(sectionNoticesConfig().delayMs).toBe(delayMs);
	});
});
