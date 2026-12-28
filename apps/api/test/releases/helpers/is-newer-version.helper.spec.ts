import { isNewerVersion } from "../../../src/releases/helpers/is-newer-version.helper";

describe("isNewerVersion", () => {
	it.each([
		["1.2.0", "1.1.0"],
		["1.10.0", "1.9.0"],
		["2.0.0", "1.9.0"],
		["1.2.3", "1.1.0"]
	])("takes %s as newer than %s", (candidate, current) => {
		expect(isNewerVersion(candidate, current)).toBe(true);
	});

	it.each([
		["1.1.0", "1.1.0"],
		["1.1.4", "1.1.0"],
		["1.0.0", "1.1.0"],
		["1.9.0", "2.0.0"]
	])("does not take %s as newer than %s", (candidate, current) => {
		expect(isNewerVersion(candidate, current)).toBe(false);
	});
});
