import {
	Body,
	Controller,
	HttpCode,
	HttpStatus,
	Post,
	Req,
	Res,
	UseGuards
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request, Response } from "express";

import { ClientIp } from "../common/decorators/client-ip.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import { UserAgent } from "../common/decorators/user-agent.decorator";
import { RouteThrottlerGuard } from "../common/throttling/route-throttler.guard";
import {
	LOGIN_THROTTLER,
	PASSWORD_CHANGE_THROTTLER,
	REFRESH_THROTTLER,
	SUMMARY_EMAIL_THROTTLER
} from "../common/throttling/throttling.constants";
import {
	REFRESH_TOKEN_COOKIE,
	REFRESH_TOKEN_COOKIE_OPTIONS
} from "./auth.constants";
import { AuthService } from "./auth.service";
import { LoginUserDto } from "./dto/login-user.dto";
import { AuthTokens } from "./interfaces/auth-tokens.interface";
import { LoginResponse } from "./responses/login.response";
import { InvalidRefreshTokenError } from "./sessions/sessions.errors";
import { readRefreshTokenCookie } from "./utils/refresh-token-cookie";

@Controller("auth")
export class AuthController {
	constructor(private readonly authService: AuthService) {}

	@UseGuards(RouteThrottlerGuard)
	@SkipThrottle({
		[REFRESH_THROTTLER]: true,
		[PASSWORD_CHANGE_THROTTLER]: true,
		[SUMMARY_EMAIL_THROTTLER]: true
	})
	@Serialize(LoginResponse)
	@HttpCode(HttpStatus.OK)
	@Post("login")
	async login(
		@Body() loginUserDto: LoginUserDto,
		@ClientIp() clientIp: string,
		@UserAgent() userAgent: string | null,
		@Res({ passthrough: true }) response: Response
	): Promise<LoginResponse> {
		const tokens = await this.authService.login(
			loginUserDto,
			clientIp,
			userAgent
		);
		return this.sendTokens(response, tokens);
	}

	@UseGuards(RouteThrottlerGuard)
	@SkipThrottle({
		[LOGIN_THROTTLER]: true,
		[PASSWORD_CHANGE_THROTTLER]: true,
		[SUMMARY_EMAIL_THROTTLER]: true
	})
	@Serialize(LoginResponse)
	@HttpCode(HttpStatus.OK)
	@Post("refresh")
	async refresh(
		@Req() request: Request,
		@UserAgent() userAgent: string | null,
		@Res({ passthrough: true }) response: Response
	): Promise<LoginResponse> {
		try {
			const tokens = await this.authService.refresh(
				readRefreshTokenCookie(request),
				userAgent
			);
			return this.sendTokens(response, tokens);
		} catch (error) {
			if (error instanceof InvalidRefreshTokenError)
				this.clearRefreshToken(response);
			throw error;
		}
	}

	@HttpCode(HttpStatus.NO_CONTENT)
	@Post("logout")
	async logout(
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response
	): Promise<void> {
		await this.authService.logout(readRefreshTokenCookie(request));
		this.clearRefreshToken(response);
	}

	private sendTokens(response: Response, tokens: AuthTokens): LoginResponse {
		response.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken.token, {
			...REFRESH_TOKEN_COOKIE_OPTIONS,
			expires: tokens.refreshToken.expiresAt
		});
		return { accessToken: tokens.accessToken };
	}

	private clearRefreshToken(response: Response): void {
		response.clearCookie(
			REFRESH_TOKEN_COOKIE,
			REFRESH_TOKEN_COOKIE_OPTIONS
		);
	}
}
