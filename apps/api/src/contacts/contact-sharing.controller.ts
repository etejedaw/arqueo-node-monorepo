import {
	Controller,
	Delete,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Put
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { ContactSharingService } from "./contact-sharing.service";

@Controller("contacts/:id/sharing")
export class ContactSharingController {
	constructor(
		private readonly contactSharingService: ContactSharingService
	) {}

	@Auth("contacts:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Put()
	async share(
		@CurrentUser() user: AuthUser,
		@Param("id", ParseUUIDPipe) id: string
	): Promise<void> {
		await this.contactSharingService.share(user.id, id);
	}

	@Auth("contacts:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete()
	async unshare(
		@CurrentUser() user: AuthUser,
		@Param("id", ParseUUIDPipe) id: string
	): Promise<void> {
		await this.contactSharingService.unshare(user.id, id);
	}
}
