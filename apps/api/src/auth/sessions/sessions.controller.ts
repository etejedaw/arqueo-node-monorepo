import {
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Query
} from "@nestjs/common";

import { Serialize } from "../../common/decorators/serialize.decorator";
import { Auth } from "../decorators/auth.decorator";
import { CurrentSessionId } from "../decorators/current-session-id.decorator";
import { CurrentUser } from "../decorators/current-user.decorator";
import type { AuthUser } from "../interfaces/auth-user.interface";
import { SessionScopeDto } from "./dto/session-scope.dto";
import { ListedSession } from "./interfaces/listed-session.interface";
import { SessionResponse } from "./responses/session.response";
import { SessionsService } from "./sessions.service";

@Controller("users/me/sessions")
export class SessionsController {
	constructor(private readonly sessionsService: SessionsService) {}

	@Auth()
	@Serialize(SessionResponse)
	@Get()
	async findAll(
		@CurrentUser() user: AuthUser,
		@CurrentSessionId() sessionId: string
	): Promise<ListedSession[]> {
		return await this.sessionsService.findOpen(user.id, sessionId);
	}

	@Auth()
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete()
	async closeMany(
		@CurrentUser() user: AuthUser,
		@CurrentSessionId() sessionId: string,
		@Query() { scope }: SessionScopeDto
	): Promise<void> {
		if (scope === "all") await this.sessionsService.closeAll(user.id);
		else await this.sessionsService.closeOthers(user.id, sessionId);
	}

	@Auth()
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete(":id")
	async close(
		@CurrentUser() user: AuthUser,
		@Param("id", ParseUUIDPipe) id: string
	): Promise<void> {
		await this.sessionsService.close(user.id, id);
	}
}
