import { Controller, Get, Query } from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { Serialize } from "../common/decorators/serialize.decorator";
import { ActivityQueryDto } from "./dto/activity-query.dto";
import type { ActivityEvent } from "./interfaces/activity-event.interface";
import type { EventPage } from "./interfaces/event-page.interface";
import { ActivityPageResponse } from "./responses/activity-page.response";
import { SecurityLogService } from "./security-log.service";

@Controller("users/me/security-events")
export class ActivityController {
	constructor(private readonly securityLogService: SecurityLogService) {}

	@Auth("activity:read")
	@Serialize(ActivityPageResponse)
	@Get()
	async findOwn(
		@CurrentUser() user: AuthUser,
		@Query() query: ActivityQueryDto
	): Promise<EventPage<ActivityEvent>> {
		return await this.securityLogService.findOwn(user.id, query);
	}
}
