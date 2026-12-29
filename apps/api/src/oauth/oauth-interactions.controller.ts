import type { HttpRedirectResponse } from "@nestjs/common";
import {
	Body,
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	Post,
	Redirect,
	Req,
	Res
} from "@nestjs/common";
import type { Request, Response } from "express";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { RequestOrigin } from "../common/client-origin/request-origin.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import { ApproveConnectionDto } from "./dto/approve-connection.dto";
import type { ConnectionRequest } from "./interfaces/connection-request.interface";
import { CONSENT_PAGE_PATH } from "./oauth.constants";
import { OauthService } from "./oauth.service";
import { ConnectionDecisionResponse } from "./responses/connection-decision.response";
import { ConnectionRequestResponse } from "./responses/connection-request.response";

@Controller("oauth/interactions/:uid")
export class OauthInteractionsController {
	constructor(private readonly oauthService: OauthService) {}

	@Redirect()
	@Get()
	openConsentPage(@Param("uid") uid: string): HttpRedirectResponse {
		return {
			url: `${CONSENT_PAGE_PATH}/${encodeURIComponent(uid)}`,
			statusCode: HttpStatus.SEE_OTHER
		};
	}

	@Auth()
	@Serialize(ConnectionRequestResponse)
	@Get("details")
	async describe(
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response
	): Promise<ConnectionRequest> {
		return await this.oauthService.describe(request, response);
	}

	@Auth()
	@Serialize(ConnectionDecisionResponse)
	@HttpCode(HttpStatus.OK)
	@Post("approve")
	async approve(
		@CurrentUser() user: AuthUser,
		@Body() { allowWrite }: ApproveConnectionDto,
		@RequestOrigin() origin: ClientOrigin,
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response
	): Promise<ConnectionDecisionResponse> {
		return {
			redirectTo: await this.oauthService.approve(
				request,
				response,
				user.id,
				allowWrite,
				origin
			)
		};
	}

	@Auth()
	@Serialize(ConnectionDecisionResponse)
	@HttpCode(HttpStatus.OK)
	@Post("deny")
	async deny(
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response
	): Promise<ConnectionDecisionResponse> {
		return { redirectTo: await this.oauthService.deny(request, response) };
	}
}
