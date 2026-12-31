import type { ArgumentsHost } from "@nestjs/common";

import {
	PaymentNotFoundError,
	PaymentNotLatestError,
	PaymentOutOfRangeError,
	SummaryAlreadyPaidError,
	SummaryVersionNotFoundError,
	SummaryVersionsErrorsFilter
} from "../../src/summary-versions/summary-versions.errors";

describe("summary-versions errors", () => {
	it.each([
		[new SummaryVersionNotFoundError(9), 404, "SUMMARY_VERSION_NOT_FOUND"],
		[new SummaryAlreadyPaidError(), 409, "SUMMARY_ALREADY_PAID"],
		[new PaymentNotFoundError("p"), 404, "PAYMENT_NOT_FOUND"],
		[new PaymentNotLatestError("p"), 409, "PAYMENT_NOT_LATEST"],
		[new PaymentOutOfRangeError(), 422, "SUMMARY_OUT_OF_RANGE"]
	])("answers %p with status %s and code %s", (error, statusCode, code) => {
		const json = jest.fn();
		const status = jest.fn(() => ({ json }));
		const host = {
			switchToHttp: () => ({ getResponse: () => ({ status }) })
		} as unknown as ArgumentsHost;

		new SummaryVersionsErrorsFilter().catch(error, host);

		expect(status).toHaveBeenCalledWith(statusCode);
		expect(json).toHaveBeenCalledWith({
			statusCode,
			code,
			message: error.message
		});
	});
});
