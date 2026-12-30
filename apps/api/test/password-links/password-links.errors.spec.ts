import { ArgumentsHost } from "@nestjs/common";

import {
	InvalidPasswordLinkError,
	PasswordLinksErrorsFilter
} from "../../src/password-links/password-links.errors";

describe("password links errors", () => {
	it("answers INVALID_PASSWORD_LINK with status 400", () => {
		const json = jest.fn();
		const status = jest.fn().mockReturnValue({ json });
		const host = {
			switchToHttp: () => ({ getResponse: () => ({ status }) })
		} as unknown as ArgumentsHost;

		new PasswordLinksErrorsFilter().catch(
			new InvalidPasswordLinkError(),
			host
		);

		expect(status).toHaveBeenCalledWith(400);
		expect(json).toHaveBeenCalledWith({
			statusCode: 400,
			code: "INVALID_PASSWORD_LINK",
			message:
				"The link has expired or was already used. Request a new one"
		});
	});
});
