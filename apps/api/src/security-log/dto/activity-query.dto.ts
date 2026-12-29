import { Type } from "class-transformer";
import {
	IsIn,
	IsInt,
	IsISO8601,
	IsOptional,
	IsUUID,
	Matches,
	Max,
	Min
} from "class-validator";

import { CALENDAR_DAY_PATTERN, MAX_PAGE_SIZE } from "../security-log.constants";
import type { SecurityEventType } from "../types/security-event-type.type";
import { SECURITY_EVENT_TYPES } from "../types/security-event-type.type";

export class ActivityQueryDto {
	@IsIn(SECURITY_EVENT_TYPES)
	@IsOptional()
	readonly type?: SecurityEventType;

	@IsISO8601({ strict: true })
	@Matches(CALENDAR_DAY_PATTERN)
	@IsOptional()
	readonly from?: string;

	@IsISO8601({ strict: true })
	@Matches(CALENDAR_DAY_PATTERN)
	@IsOptional()
	readonly to?: string;

	@IsUUID() @IsOptional() readonly cursor?: string;

	@Max(MAX_PAGE_SIZE)
	@Min(1)
	@IsInt()
	@Type(() => Number)
	@IsOptional()
	readonly limit?: number;
}
