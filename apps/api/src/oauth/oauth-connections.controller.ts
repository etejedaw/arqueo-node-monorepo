import {
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { RequestOrigin } from "../common/client-origin/request-origin.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import type { Connection } from "./interfaces/connection.interface";
import { OauthConnectionsService } from "./oauth-connections.service";
import { ConnectionResponse } from "./responses/connection.response";

@Controller("oauth/connections")
export class OauthConnectionsController {
	constructor(private readonly connectionsService: OauthConnectionsService) {}

	@Auth()
	@Serialize(ConnectionResponse)
	@Get()
	async findAll(@CurrentUser() user: AuthUser): Promise<Connection[]> {
		return await this.connectionsService.findAll(user.id);
	}

	@Auth()
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete(":id")
	async remove(
		@CurrentUser() user: AuthUser,
		@Param("id", ParseUUIDPipe) id: string,
		@RequestOrigin() origin: ClientOrigin
	): Promise<void> {
		await this.connectionsService.remove(user.id, id, origin);
	}
}
