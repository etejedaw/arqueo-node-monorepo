import { composeSummaryEmail } from "../../../src/contact-summaries/helpers/compose-summary-email.helper";
import { renderSummaryEmail } from "../../../src/contact-summaries/utils/render-summary-email";
import { SUMMARY } from "../../helpers/contact-summary.helper";

const EMAIL = composeSummaryEmail(
	SUMMARY,
	{ year: 2026, month: 12 },
	"Esteban"
);

function shownTexts(html: string): string[] {
	return html.split(/[<>]/).map(text => text.trim().replace(/\s+/g, " "));
}

describe("renderSummaryEmail", () => {
	it("shows every group with its lines, items and subtotal", () => {
		const { subject, html } = renderSummaryEmail(EMAIL);

		expect(subject).toBe(EMAIL.subject);
		expect(shownTexts(html.value)).toEqual(
			expect.arrayContaining([
				"Diciembre 2026",
				"Prici",
				"Total que te toca pagar",
				"$810.000",
				"Gastos que compartimos",
				"Arriendo",
				"$475.000",
				"Lo que me pagas a mí",
				"cuota 3 de 8",
				"3 dic",
				"Farmacia",
				"$245.000",
				"Ajustes",
				"+$90.000"
			])
		);
	});

	it("says who sends it and links to the page of the project", () => {
		const { html } = renderSummaryEmail(EMAIL);
		const [, footnote] =
			/(Esteban te envía[\s\S]*?)<\/td>/.exec(html.value) ?? [];

		expect(footnote).toContain('href="https://arqueo.web.etejeda.dev/"');
		expect(
			footnote
				.replace(/<[^>]*>/g, "")
				.replace(/\s+/g, " ")
				.trim()
		).toBe("Esteban te envía este resumen desde Arqueo.");
	});

	it("leaves out the names of the sections, which are only for the owner", () => {
		expect(renderSummaryEmail(EMAIL).html.value).not.toMatch(/Hogar|Otros/);
	});

	it("escapes the texts that someone wrote", () => {
		const { html } = renderSummaryEmail({
			...EMAIL,
			name: "<script>alert(1)</script>"
		});

		expect(html.value).not.toContain("<script");
		expect(html.value).toContain("&lt;script&gt;");
	});

	it("shows only the header for a month without movements", () => {
		const texts = shownTexts(
			renderSummaryEmail({ ...EMAIL, columns: [] }).html.value
		);

		expect(texts).toContain("Prici");
		expect(texts).not.toContain("Subtotal");
	});
});
