import { provideAppLocale } from "../../core/locale/app-locale";
import { drawSummaryPicture, wrapText } from "./draw-summary-picture";
import { summaryPicture } from "./summary-picture";
import { restoreCanvas, stubCanvas } from "./testing/canvas-double";
import { summaryFixture } from "./testing/contact-summary-fixtures";

const DECEMBER = { year: 2026, month: 12 };

describe("drawSummaryPicture", () => {
	beforeAll(() => {
		provideAppLocale();
	});

	afterEach(restoreCanvas);

	it("draws every line, item, subtotal and the total as a png", async () => {
		const { writtenTexts } = stubCanvas();

		const png = await drawSummaryPicture(
			summaryPicture(summaryFixture(), DECEMBER)
		);

		expect(png.type).toBe("image/png");
		for (const text of [
			"Diciembre 2026",
			"Prici",
			"Arriendo",
			"$475.000",
			"cuota 3 de 8",
			"Farmacia",
			"Remanente Crédito",
			"$810.000"
		]) {
			expect(writtenTexts).toContain(text);
		}
	});

	it("fails when the browser cannot produce the image", async () => {
		stubCanvas();
		vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
			done => done(null)
		);

		await expect(
			drawSummaryPicture(summaryPicture(summaryFixture(), DECEMBER))
		).rejects.toThrow();
	});
});

describe("wrapText", () => {
	const widthOf = (text: string) => text.length;

	it("breaks between words", () => {
		expect(wrapText("Gastos comunes del mes", 14, widthOf)).toEqual([
			"Gastos comunes",
			"del mes"
		]);
	});

	it("breaks a word that does not fit in a row", () => {
		expect(wrapText("un supercalifragilístico", 10, widthOf)).toEqual([
			"un",
			"supercalif",
			"ragilístic",
			"o"
		]);
	});
});
