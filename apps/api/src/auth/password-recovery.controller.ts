import {
	Body,
	Controller,
	HttpCode,
	HttpStatus,
	Logger,
	Post,
	Req,
	Res,
	UseGuards
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request, Response } from "express";

import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { RequestOrigin } from "../common/client-origin/request-origin.decorator";
import { RouteThrottlerGuard } from "../common/throttling/route-throttler.guard";
import {
	LOGIN_THROTTLER,
	PASSWORD_CHANGE_THROTTLER,
	REFRESH_THROTTLER,
	SUMMARY_EMAIL_THROTTLER
} from "../common/throttling/throttling.constants";
import { MailService } from "../mail/mail.service";
import { AuthService } from "./auth.service";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { RecoverPasswordDto } from "./dto/recover-password.dto";
import { PasswordRecoveryService } from "./password-recovery.service";
import {
	clearRefreshTokenCookie,
	readRefreshTokenCookie
} from "./utils/refresh-token-cookie";

@UseGuards(RouteThrottlerGuard)
@SkipThrottle({
	[LOGIN_THROTTLER]: true,
	[REFRESH_THROTTLER]: true,
	[PASSWORD_CHANGE_THROTTLER]: true,
	[SUMMARY_EMAIL_THROTTLER]: true
})
@Controller("auth")
export class PasswordRecoveryController {
	private readonly logger = new Logger(PasswordRecoveryController.name);

	constructor(
		private readonly passwordRecoveryService: PasswordRecoveryService,
		private readonly authService: AuthService,
		private readonly mailService: MailService
	) {}

	@HttpCode(HttpStatus.ACCEPTED)
	@Post("forgot-password")
	forgot(
		@Body() { email }: ForgotPasswordDto,
		@RequestOrigin() origin: ClientOrigin,
		@Res({ passthrough: true }) response: Response
	): void {
		this.mailService.assertConfigured();
		response.once("close", () => void this.emailLink(email, origin));
	}

	@HttpCode(HttpStatus.NO_CONTENT)
	@Post("recover-password")
	async recover(
		@Body() recoverPasswordDto: RecoverPasswordDto,
		@RequestOrigin() origin: ClientOrigin,
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response
	): Promise<void> {
		await this.passwordRecoveryService.recover(recoverPasswordDto, origin);
		await this.authService.logout(readRefreshTokenCookie(request));
		clearRefreshTokenCookie(response);
	}

	private async emailLink(
		email: string,
		origin: ClientOrigin
	): Promise<void> {
		try {
			const recoveryEmail = await this.passwordRecoveryService.createLink(
				email,
				origin
			);
			if (recoveryEmail)
				await this.mailService.sendBranded(
					recoveryEmail.to,
					recoveryEmail.content
				);
		} catch (error) {
			this.logger.error("Password link could not be sent", error);
		}
	}
}
