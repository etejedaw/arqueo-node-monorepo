import {
	hashRecordKey,
	isIssuedBeforePasswordChange,
	isRecordExpired,
	recordExpiresAt
} from "../../../src/oauth/helpers/oauth-record.helper";

const NOW = new Date("2026-01-15T12:00:00.000Z");
const NOW_SECONDS = NOW.getTime() / 1_000;

describe("hashRecordKey", () => {
	it("is stable and hides the key", () => {
		expect(hashRecordKey("secret")).toBe(hashRecordKey("secret"));
		expect(hashRecordKey("secret")).toMatch(/^[0-9a-f]{64}$/);
	});
});

describe("recordExpiresAt", () => {
	it("adds the seconds to the current time", () => {
		expect(recordExpiresAt(60, NOW)).toEqual(
			new Date("2026-01-15T12:01:00.000Z")
		);
	});

	it("never expires without a lifetime", () => {
		expect(recordExpiresAt(undefined, NOW)).toBeNull();
		expect(isRecordExpired(null, NOW)).toBe(false);
	});
});

describe("isRecordExpired", () => {
	it.each([
		[-1, true],
		[0, true],
		[1, false]
	])("with %d ms left answers %s", (msLeft, expected) => {
		expect(isRecordExpired(new Date(NOW.getTime() + msLeft), NOW)).toBe(
			expected
		);
	});
});

describe("isIssuedBeforePasswordChange", () => {
	it.each([
		[-1, true],
		[0, true],
		[1, false]
	])(
		"a token issued %d seconds after the change answers %s",
		(offset, expected) => {
			expect(
				isIssuedBeforePasswordChange(NOW_SECONDS + offset, NOW)
			).toBe(expected);
		}
	);

	it("accepts any token when the password never changed", () => {
		expect(isIssuedBeforePasswordChange(0, null)).toBe(false);
	});
});
