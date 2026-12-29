import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import { PasswordPolicy } from "../../../src/common/decorators/password-policy.decorator";

class PasswordHolder {
	@PasswordPolicy() readonly password: unknown;
}

async function brokenRules(password: unknown): Promise<string[]> {
	const errors = await validate(
		plainToInstance(PasswordHolder, { password })
	);

	return errors.flatMap(({ constraints }) => Object.keys(constraints ?? {}));
}

describe("PasswordPolicy", () => {
	it.each([
		"Abcd-123",
		"Abcdefgh-123456",
		"Mi clave 1!",
		"Contraseña-1",
		"ÑANDÚ-verde-1",
		"Clave123🔑",
		"Привет-123"
	])("accepts %p", async password => {
		expect(await brokenRules(password)).toEqual([]);
	});

	it.each([
		["shorter than 8 characters", "Abc-123", "minLength"],
		["longer than 15 characters", "Abcdefgh-1234567", "maxLength"],
		["without uppercase", "abcd-1234", "hasRequiredCharacters"],
		["without lowercase", "ABCD-1234", "hasRequiredCharacters"],
		["without a number", "Abcd-efgh", "hasRequiredCharacters"],
		["without a symbol", "Abcd1234", "hasRequiredCharacters"],
		["with a space as its symbol", "Abcd 1234", "hasRequiredCharacters"]
	])("rejects a password %s", async (_case, password, rule) => {
		expect(await brokenRules(password)).toEqual([rule]);
	});

	it.each([null, undefined, 12345678, ["Abcd-123"], {}])(
		"rejects the non string value %p",
		async value => {
			expect(await brokenRules(value)).toContain("hasRequiredCharacters");
		}
	);
});
