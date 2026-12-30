import { containsPersonalData, passwordLength } from "./password-policy";

const owner = { name: "María José Núñez", email: "mj.libros@arqueo.test" };

describe("password policy", () => {
	it.each(["x-José-2026", "x-NUÑEZ-26a", "x-maria-2026", "x-Libros-2026"])(
		"finds personal data in %s, as the API does",
		password => {
			expect(containsPersonalData(password, owner)).toBe(true);
		}
	);

	it.each(["Fmj-2026", "Arqueo-2026"])(
		"ignores the short fragments and the domain in %s",
		password => {
			expect(containsPersonalData(password, owner)).toBe(false);
		}
	);

	it("counts an emoji as one character, as the API does", () => {
		expect(passwordLength("Clave1🔑")).toBe(7);
	});
});
