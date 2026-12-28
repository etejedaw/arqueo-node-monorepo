import { HttpErrorResponse } from "@angular/common/http";

import { apiErrorCode } from "../../core/utils/api-error";

const NOT_FOUND_STATUS = 404;

export function isMissingMonth(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse &&
		error.status === NOT_FOUND_STATUS &&
		apiErrorCode(error) === "PERIOD_NOT_FOUND"
	);
}
