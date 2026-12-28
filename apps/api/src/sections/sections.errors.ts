import { HttpStatus } from "@nestjs/common";

import { DomainError } from "../common/errors/domain.error";
import { createErrorsFilter } from "../common/filters/create-errors-filter";
import type { FieldError } from "../common/validation/field-error.interface";
import { VALIDATION_FAILED_MESSAGE } from "../common/validation/validation-exception.factory";

export class SectionNotFoundError extends DomainError {
	readonly code = "SECTION_NOT_FOUND";

	constructor(readonly sectionId: string) {
		super("The section does not exist");
	}
}

export class SectionCodeAlreadyInUseError extends DomainError {
	readonly code = "SECTION_CODE_ALREADY_IN_USE";

	constructor(readonly sectionCode: string) {
		super("A section with that code already exists in this month");
	}
}

export class SectionNotEmptyError extends DomainError {
	readonly code = "SECTION_NOT_EMPTY";

	constructor(readonly sectionId: string) {
		super("The section has transactions and cannot be deleted");
	}
}

export class SectionOrderOutdatedError extends DomainError {
	readonly code = "SECTION_ORDER_OUTDATED";

	constructor(readonly periodId: string) {
		super("The order does not match the current sections of the month");
	}
}

export class InvalidNotifyContactError extends DomainError {
	readonly code = "VALIDATION_FAILED";
	readonly details: FieldError[] = [
		{
			field: "notifyContact",
			messages: ["Needs an active default contact with an email"]
		}
	];

	constructor() {
		super(VALIDATION_FAILED_MESSAGE);
	}
}

export const SectionsErrorsFilter = createErrorsFilter([
	[SectionNotFoundError, HttpStatus.NOT_FOUND],
	[SectionCodeAlreadyInUseError, HttpStatus.CONFLICT],
	[SectionNotEmptyError, HttpStatus.CONFLICT],
	[SectionOrderOutdatedError, HttpStatus.CONFLICT],
	[InvalidNotifyContactError, HttpStatus.UNPROCESSABLE_ENTITY]
]);
