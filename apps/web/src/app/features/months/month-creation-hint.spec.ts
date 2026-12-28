import { monthCreationHint } from "./month-creation-hint";

const november = { year: 2026, month: 11 };
const january = { year: 2027, month: 1 };

describe("monthCreationHint", () => {
	it("names the latest earlier month and says the repeated entries come along", () => {
		const hint = monthCreationHint({ year: 2026, month: 12 }, [
			january,
			november
		]);

		expect(hint).toContain("se copian las secciones de noviembre 2026");
		expect(hint).toContain("los asientos que se repiten");
	});

	it("says a month before all the others copies the closest one but has no entries", () => {
		const hint = monthCreationHint({ year: 2025, month: 3 }, [
			january,
			november
		]);

		expect(hint).toContain("se copian las secciones de noviembre 2026");
		expect(hint).toContain("nace sin asientos");
	});

	it("says the only month starts empty", () => {
		expect(monthCreationHint(november, [])).toContain("parte vacío");
	});

	it("promises nothing about a specific month while the months are unknown", () => {
		const hint = monthCreationHint(november, null);

		expect(hint).toContain("del mes más cercano, si tienes otro");
		expect(hint).toContain("solo llegan desde meses anteriores");
	});
});
