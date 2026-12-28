import { isFullEmail } from "./email-rules";

describe("isFullEmail", () => {
	it.each(["prici@correo.cl", "a.b+c@mail.example.com"])(
		"accepts %s",
		text => {
			expect(isFullEmail(text)).toBe(true);
		}
	);

	it.each(["", "prici", "prici@correo", "a b@correo.cl", "a@b@correo.cl"])(
		"rejects %j",
		text => {
			expect(isFullEmail(text)).toBe(false);
		}
	);
});
