import { renderBrandedEmail } from "../../../src/mail/utils/render-branded-email";
import { EMAIL } from "../../helpers/mail.helper";

describe("renderBrandedEmail", () => {
	it("keeps the subject as it is", () => {
		expect(renderBrandedEmail(EMAIL).subject).toBe(
			"Restablece tu contraseña"
		);
	});

	it("writes a text part without the preheader", () => {
		expect(renderBrandedEmail(EMAIL).text).toBe(
			[
				"Elige una contraseña nueva",
				"",
				"Hola, Camila:",
				"",
				"Recibimos una solicitud para tu cuenta.",
				"",
				"Elegir contraseña: https://arqueo.test/reset?token=abc&lang=es",
				"",
				"- Vence en 30 minutos.",
				"- Sirve una sola vez.",
				"",
				"Si no lo pediste, ignora este correo."
			].join("\n")
		);
	});

	it("shows every part of the email in the HTML", () => {
		const shownTexts = renderBrandedEmail(EMAIL)
			.html.value.split(/[<>]/)
			.map(text => text.trim());

		for (const text of [
			EMAIL.preheader,
			EMAIL.eyebrow,
			EMAIL.heading,
			...EMAIL.paragraphs,
			EMAIL.action.label,
			...EMAIL.notes,
			EMAIL.footnote
		])
			expect(shownTexts).toContain(text);
	});

	it("links the button and the fallback to the escaped URL", () => {
		const { value } = renderBrandedEmail(EMAIL).html;

		expect(
			value.split(
				'href="https://arqueo.test/reset?token=abc&amp;lang=es"'
			)
		).toHaveLength(3);
	});

	it("escapes markup in the HTML and leaves the text part intact", () => {
		const name = '<img src=x onerror="alert(1)">';
		const { html, text } = renderBrandedEmail({
			...EMAIL,
			paragraphs: [name]
		});

		expect(html.value).not.toContain("<img");
		expect(html.value).toContain("&lt;img src=x");
		expect(text).toContain(name);
	});
});
