import { HttpErrorResponse } from "@angular/common/http";

import {
	ERROR_MESSAGES,
	errorMessage,
	NETWORK_ERROR_MESSAGE
} from "./error-messages";

function failure(status: number, error: unknown) {
	return new HttpErrorResponse({ status, error });
}

describe("errorMessage", () => {
	it("translates a known code to Spanish", () => {
		const error = failure(401, {
			statusCode: 401,
			code: "INVALID_CREDENTIALS",
			message: "The email or password is incorrect"
		});

		expect(errorMessage(error, "Fallback")).toBe(
			"El email o la contraseña no son correctos."
		);
	});

	it("falls back to the API message for a code it does not know", () => {
		const error = failure(409, {
			statusCode: 409,
			code: "SOMETHING_NEW",
			message: "Something new happened"
		});

		expect(errorMessage(error, "Fallback")).toBe("Something new happened");
	});

	it.each([
		[
			"a body that is not an API error",
			failure(502, "<html>Bad gateway</html>")
		],
		["an error without a body", failure(500, null)],
		["something that is not an HTTP error", new Error("boom")]
	])("uses the fallback for %s", (_case, error) => {
		expect(errorMessage(error, "Fallback")).toBe("Fallback");
	});

	it("explains a network failure", () => {
		expect(
			errorMessage(failure(0, new ProgressEvent("error")), "Fallback")
		).toBe(NETWORK_ERROR_MESSAGE);
	});

	it("has a Spanish message for every code the API sends today", () => {
		const apiCodes = [
			"BAD_REQUEST",
			"UNAUTHORIZED",
			"FORBIDDEN",
			"NOT_FOUND",
			"PAYLOAD_TOO_LARGE",
			"UNSUPPORTED_MEDIA_TYPE",
			"TOO_MANY_REQUESTS",
			"INTERNAL_ERROR",
			"USER_EMAIL_CHANGED",
			"VALIDATION_FAILED",
			"INVALID_CREDENTIALS",
			"INVALID_PASSWORD_LINK",
			"INVALID_REFRESH_TOKEN",
			"REFRESH_TOKEN_ALREADY_ROTATED",
			"OAUTH_INTERACTION_NOT_FOUND",
			"OAUTH_CONNECTION_NOT_FOUND",
			"SESSION_NOT_FOUND",
			"CURRENT_PASSWORD_INCORRECT",
			"USER_NOT_FOUND",
			"EMAIL_ALREADY_IN_USE",
			"LAST_ADMIN",
			"MAIL_DISABLED",
			"MAIL_SEND_ERROR",
			"CONTACT_NOT_FOUND",
			"CONTACT_EMAIL_ALREADY_IN_USE",
			"CONTACT_STILL_ACTIVE",
			"CONTACT_WITHOUT_EMAIL",
			"CONTACT_IN_USE",
			"DEBT_NOT_FOUND",
			"PERIOD_NOT_FOUND",
			"PERIOD_ALREADY_EXISTS",
			"PERIOD_CLOSED",
			"INVALID_PERIOD",
			"SECTION_NOT_FOUND",
			"SECTION_CODE_ALREADY_IN_USE",
			"SECTION_NOT_EMPTY",
			"SECTION_ORDER_OUTDATED",
			"INVALID_SHARE",
			"SUMMARY_OUT_OF_RANGE",
			"SUMMARY_CHANGED",
			"SUMMARY_ALREADY_PAID",
			"SUMMARY_VERSION_NOT_FOUND",
			"PAYMENT_NOT_LATEST",
			"PAYMENT_NOT_FOUND",
			"TRANSACTION_NOT_FOUND",
			"TRANSACTION_ITEM_NOT_FOUND",
			"TRANSACTION_AMOUNT_FROM_ITEMS",
			"TRANSACTION_HAS_OWN_AMOUNT",
			"TRANSACTION_AMOUNT_OUT_OF_RANGE",
			"TRANSACTION_SHARE_OUT_OF_RANGE",
			"INSTALLMENT_ALREADY_SET",
			"TRANSACTION_ALREADY_IN_SERIES",
			"TRANSACTION_ORDER_OUTDATED"
		];

		expect(Object.keys(ERROR_MESSAGES).sort()).toEqual(
			[...apiCodes].sort()
		);
	});
});
