import { IsOptional, IsUUID } from "class-validator";

import { ActivityQueryDto } from "./activity-query.dto";

export class SecurityEventsQueryDto extends ActivityQueryDto {
	@IsUUID() @IsOptional() readonly userId?: string;
}
