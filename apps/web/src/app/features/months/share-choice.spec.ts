import {
	leavesRest,
	previewShare,
	shareBody,
	shareValueError
} from "./share-choice";

describe("share choice", () => {
	it("sends no share when the default applies", () => {
		expect(shareBody(null, "50")).toEqual({
			shareType: null,
			shareValue: null
		});
		expect(shareValueError(null, "")).toBeNull();
	});

	it("sends the chosen type with its whole value", () => {
		expect(shareBody("percent", "50")).toEqual({
			shareType: "percent",
			shareValue: 50
		});
		expect(shareBody("fixed", "150000")).toEqual({
			shareType: "fixed",
			shareValue: 150000
		});
	});

	it("explains a missing or invalid value", () => {
		expect(shareValueError("percent", "")).toBe(
			"Escribe un porcentaje entero, de 0 a 100."
		);
		expect(shareValueError("percent", "120")).toBe(
			"El porcentaje va de 0 a 100."
		);
		expect(shareValueError("fixed", "-5")).toBe(
			"Escribe un monto entero en pesos."
		);
		expect(shareValueError("fixed", "150000")).toBeNull();
	});
});

describe("leavesRest", () => {
	it("leaves a rest unless my share is the whole percentage", () => {
		expect(leavesRest("percent", "100")).toBe(false);
		expect(leavesRest("percent", "50")).toBe(true);
		expect(leavesRest("fixed", "100")).toBe(true);
	});
});

describe("previewShare", () => {
	it.each([
		[400000, "60", 240000],
		[5, "50", 3],
		[-5, "50", -3],
		[1, "49", 0],
		[-1, "49", 0],
		[Number.MAX_SAFE_INTEGER, "50", 4503599627370496]
	])(
		"rounds %d at %s percent like the API, half away from zero",
		(amount, value, expected) => {
			expect(previewShare(amount, "percent", value)).toBe(expected);
		}
	);

	it.each([
		[400000, "240000", 240000],
		[1000, "5000", 1000],
		[-1000, "300", -300],
		[-1000, "5000", -1000],
		[-1000, "0", 0]
	])(
		"caps the fixed share of %d with %s and takes its sign",
		(amount, value, expected) => {
			expect(previewShare(amount, "fixed", value)).toBe(expected);
		}
	);

	it("keeps the whole amount without a share and has no answer for an invalid value", () => {
		expect(previewShare(1000, null, "")).toBe(1000);
		expect(previewShare(1000, "percent", "")).toBeNull();
		expect(previewShare(1000, "percent", "101")).toBeNull();
		expect(previewShare(1000, "fixed", "-1")).toBeNull();
	});
});
