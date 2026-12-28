import { Expose, Type } from "class-transformer";

import { PeriodResponse } from "../../periods/responses/period.response";

export class MonthsResultResponse {
	@Expose()
	@Type(() => PeriodResponse)
	readonly months: PeriodResponse[];
}
