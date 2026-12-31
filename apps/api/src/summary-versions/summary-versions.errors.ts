import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";

export class SummaryVersionNotFoundError extends DomainError {
	readonly code = "SUMMARY_VERSION_NOT_FOUND";

	constructor(readonly number: number) {
		super("The version of the summary does not exist");
	}
}

export class SummaryAlreadyPaidError extends DomainError {
	readonly code = "SUMMARY_ALREADY_PAID";

	constructor() {
		super("There is nothing left to pay in that version of the summary");
	}
}

export class PaymentNotFoundError extends DomainError {
	readonly code = "PAYMENT_NOT_FOUND";

	constructor(readonly paymentId: string) {
		super("The payment does not exist");
	}
}

export class PaymentNotLatestError extends DomainError {
	readonly code = "PAYMENT_NOT_LATEST";

	constructor(readonly paymentId: string) {
		super("Only the latest payment can be undone");
	}
}

export class PaymentOutOfRangeError extends DomainError {
	readonly code = "SUMMARY_OUT_OF_RANGE";

	constructor() {
		super("The difference with what was paid is out of the allowed range");
	}
}

export const SummaryVersionsErrorsFilter = createErrorsFilter([
	[SummaryVersionNotFoundError, HttpStatus.NOT_FOUND],
	[SummaryAlreadyPaidError, HttpStatus.CONFLICT],
	[PaymentNotFoundError, HttpStatus.NOT_FOUND],
	[PaymentNotLatestError, HttpStatus.CONFLICT],
	[PaymentOutOfRangeError, HttpStatus.UNPROCESSABLE_ENTITY]
]);
