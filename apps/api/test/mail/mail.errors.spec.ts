import { ArgumentsHost } from "@nestjs/common";
import { FILTER_CATCH_EXCEPTIONS } from "@nestjs/common/constants";

import {
	MailDisabledError,
	MailErrorsFilter,
	MailSendError
} from "../../src/mail/mail.errors";

describe("mail errors", () => {
	it.each([
		{
			error: new MailDisabledError(),
			statusCode: 503,
			code: "MAIL_DISABLED",
			message: "Email delivery is not set up on this instance"
		},
		{
			error: new MailSendError(),
			statusCode: 502,
			code: "MAIL_SEND_ERROR",
			message: "The email could not be sent. Try again later"
		}
	])(
		"answers $code with status $statusCode",
		({ error, statusCode, code, message }) => {
			const json = jest.fn();
			const status = jest.fn().mockReturnValue({ json });
			const host = {
				switchToHttp: () => ({ getResponse: () => ({ status }) })
			} as unknown as ArgumentsHost;

			new MailErrorsFilter().catch(error, host);

			expect(status).toHaveBeenCalledWith(statusCode);
			expect(json).toHaveBeenCalledWith({ statusCode, code, message });
		}
	);

	it("catches exactly the errors of the mail module", () => {
		expect(
			Reflect.getMetadata(FILTER_CATCH_EXCEPTIONS, MailErrorsFilter)
		).toEqual([MailDisabledError, MailSendError]);
	});
});
