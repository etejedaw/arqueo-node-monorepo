import { containsPersonalData } from "../../../src/common/passwords/password-policy";

const OWNER = { name: "María José Núñez", email: "mj.libros+x@arqueo.test" };

describe("containsPersonalData", () => {
	it.each([
		["a word of the name", "x-José-2026"],
		["a word of the name in other case", "x-NÚÑEZ-2026a"],
		["a word of the name without accents", "x-maria-2026"],
		["a part of the local part of the email", "x-Libros-2026"],
		["the whole local part of the email", "MJ.LIBROS+X-1a"]
	])("finds %s", (_case, password) => {
		expect(containsPersonalData(password, OWNER)).toBe(true);
	});

	it.each([
		["a fragment of two letters", "Fmj-2026"],
		["the domain of the email", "Arqueo-2026"],
		["only the start of a word", "Mar-ia-2026"]
	])("ignores %s", (_case, password) => {
		expect(containsPersonalData(password, OWNER)).toBe(false);
	});

	it("ignores a name without letters or numbers", () => {
		expect(
			containsPersonalData("Abcd-1234", { name: "--", email: "a@b.cl" })
		).toBe(false);
	});
});
