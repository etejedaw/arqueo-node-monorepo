import { Controller, Get, Query } from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import { SecurityEventsQueryDto } from "./dto/security-events-query.dto";
import type { AuditedEvent } from "./interfaces/audited-event.interface";
import type { EventPage } from "./interfaces/event-page.interface";
import { SecurityEventPageResponse } from "./responses/security-event-page.response";
import { SecurityLogService } from "./security-log.service";

@Controller("admin/security-events")
export class SecurityEventsController {
	constructor(private readonly securityLogService: SecurityLogService) {}

	@Auth("security-log:read")
	@Serialize(SecurityEventPageResponse)
	@Get()
	async findAll(
		@Query() query: SecurityEventsQueryDto
	): Promise<EventPage<AuditedEvent>> {
		return await this.securityLogService.findAll(query);
	}
}
