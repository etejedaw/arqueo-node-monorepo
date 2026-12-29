import { GENERATED_PASSWORD_CHARACTERS } from "../../src/admin/admin.constants";
import { GeneratePasswordService } from "../../src/admin/generate-password.service";
import {
	containsPersonalData,
	hasRequiredCharacters
} from "../../src/common/passwords/password-policy";

const mockRandomInt = jest.fn<number, [number]>();

jest.mock("node:crypto", () => ({
	...jest.requireActual<object>("node:crypto"),
	randomInt: (max: number) => mockRandomInt(max)
}));

const { randomInt } =
	jest.requireActual<typeof import("node:crypto")>("node:crypto");

const OWNER = { name: "Ada Banks", email: "vega@arqueo.test" };

describe("GeneratePasswordService", () => {
	const service = new GeneratePasswordService();

	function givenDraws(...passwords: string[]): void {
		const draws = passwords
			.join("")
			.split("")
			.map(character => GENERATED_PASSWORD_CHARACTERS.indexOf(character));
		mockRandomInt.mockImplementation(() => draws.shift() ?? 0);
	}

	beforeEach(() => mockRandomInt.mockReset());

	it("draws each of its 15 characters from the whole alphabet with the cryptographic source", () => {
		givenDraws("aK7#mPq2wXz9R-t");

		expect(service.generatePassword(OWNER)).toBe("aK7#mPq2wXz9R-t");
		expect(mockRandomInt).toHaveBeenCalledTimes(15);
		expect(mockRandomInt).toHaveBeenCalledWith(
			GENERATED_PASSWORD_CHARACTERS.length
		);
	});

	it.each([
		["misses a kind of character", "aK7mPq2wXz9Rbbt"],
		["contains the name", "x7#Banks2x9R-tt"],
		["contains the email", "x7#VeGa32x9R-tt"]
	])("draws the whole password again when it %s", (_case, rejected) => {
		givenDraws(rejected, "aK7#mPq2wXz9R-t");

		expect(service.generatePassword(OWNER)).toBe("aK7#mPq2wXz9R-t");
	});

	it("always generates 15 characters that the policy accepts", () => {
		mockRandomInt.mockImplementation(max => randomInt(max));
		const owner = { name: "Ana Eva Luz", email: "sol.mar@arqueo.test" };

		for (let round = 0; round < 500; round++) {
			const password = service.generatePassword(owner);

			expect(password).toHaveLength(15);
			expect(hasRequiredCharacters(password)).toBe(true);
			expect(containsPersonalData(password, owner)).toBe(false);
		}
	});

	it("has no repeated character in its alphabet, which would come up more often", () => {
		expect(new Set(GENERATED_PASSWORD_CHARACTERS).size).toBe(
			GENERATED_PASSWORD_CHARACTERS.length
		);
	});
});
