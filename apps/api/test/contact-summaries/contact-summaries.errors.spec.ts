import { ArgumentsHost } from "@nestjs/common";

import {
	ContactSummariesErrorsFilter,
	ContactSummaryOutOfRangeError,
	ContactWithoutEmailError
} from "../../src/contact-summaries/contact-summaries.errors";

describe("contact-summaries errors", () => {
	it("answers SUMMARY_OUT_OF_RANGE with status 422", () => {
		const json = jest.fn();
		const status = jest.fn(() => ({ json }));
		const host = {
			switchToHttp: () => ({ getResponse: () => ({ status }) })
		} as unknown as ArgumentsHost;

		new ContactSummariesErrorsFilter().catch(
			new ContactSummaryOutOfRangeError(),
			host
		);

		expect(status).toHaveBeenCalledWith(422);
		expect(json).toHaveBeenCalledWith({
			statusCode: 422,
			code: "SUMMARY_OUT_OF_RANGE",
			message:
				"A total in the contact summary is out of the allowed range"
		});
	});

	it("answers CONTACT_WITHOUT_EMAIL with status 409", () => {
		const json = jest.fn();
		const status = jest.fn(() => ({ json }));
		const host = {
			switchToHttp: () => ({ getResponse: () => ({ status }) })
		} as unknown as ArgumentsHost;

		new ContactSummariesErrorsFilter().catch(
			new ContactWithoutEmailError(),
			host
		);

		expect(status).toHaveBeenCalledWith(409);
		expect(json).toHaveBeenCalledWith({
			statusCode: 409,
			code: "CONTACT_WITHOUT_EMAIL",
			message: "The contact has no email"
		});
	});
});
