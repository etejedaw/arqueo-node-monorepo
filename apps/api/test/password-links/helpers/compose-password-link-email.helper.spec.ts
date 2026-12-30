import { composePasswordLinkEmail } from "../../../src/password-links/helpers/compose-password-link-email.helper";

const ORIGIN = "https://arqueo.test";

describe("composePasswordLinkEmail", () => {
	it("puts the token in the fragment, which never reaches a server", () => {
		const { action } = composePasswordLinkEmail(
			{ kind: "recovery", token: "abc", expiresInHours: 1 },
			"Ada",
			ORIGIN
		);

		expect(action.url).toBe(
			"https://arqueo.test/recover-password#token=abc"
		);
	});

	it.each([
		["recovery", 1, "Vence en 1 hora y sirve una sola vez.", "solicitud"],
		["reset", 24, "Vence en 24 horas y sirve una sola vez.", "administra"]
	] as const)(
		"says why the %s email arrives and how long it lasts",
		(kind, expiresInHours, lifetime, reason) => {
			const { paragraphs, notes } = composePasswordLinkEmail(
				{ kind, token: "abc", expiresInHours },
				"Ada",
				ORIGIN
			);

			expect(paragraphs[0]).toBe("Hola, Ada:");
			expect(paragraphs[1]).toContain(reason);
			expect(notes[0]).toBe(lifetime);
		}
	);
});
