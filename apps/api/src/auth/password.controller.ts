import {
	Body,
	Controller,
	HttpCode,
	HttpStatus,
	Patch,
	UnauthorizedException,
	UseGuards
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";

import { RouteThrottlerGuard } from "../common/throttling/route-throttler.guard";
import {
	LOGIN_THROTTLER,
	REFRESH_THROTTLER,
	SUMMARY_EMAIL_THROTTLER
} from "../common/throttling/throttling.constants";
import { UserNotFoundError } from "../users/users.errors";
import { AuthService } from "./auth.service";
import { Auth } from "./decorators/auth.decorator";
import { CurrentSessionId } from "./decorators/current-session-id.decorator";
import { CurrentUser } from "./decorators/current-user.decorator";
import { ChangePasswordDto } from "./dto/change-password.dto";
import type { AuthUser } from "./interfaces/auth-user.interface";
import { SessionNotFoundError } from "./sessions/sessions.errors";

@Controller("users/me/password")
export class PasswordController {
	constructor(private readonly authService: AuthService) {}

	@UseGuards(RouteThrottlerGuard)
	@SkipThrottle({
		[LOGIN_THROTTLER]: true,
		[REFRESH_THROTTLER]: true,
		[SUMMARY_EMAIL_THROTTLER]: true
	})
	@Auth()
	@HttpCode(HttpStatus.NO_CONTENT)
	@Patch()
	async change(
		@CurrentUser() user: AuthUser,
		@CurrentSessionId() sessionId: string,
		@Body() changePasswordDto: ChangePasswordDto
	): Promise<void> {
		try {
			await this.authService.changePassword(
				user.id,
				sessionId,
				changePasswordDto
			);
		} catch (error) {
			if (
				error instanceof UserNotFoundError ||
				error instanceof SessionNotFoundError
			)
				throw new UnauthorizedException();
			throw error;
		}
	}
}
