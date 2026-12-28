import {
	Controller,
	Delete,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { TransactionsService } from "./transactions.service";

@Controller("contacts")
export class ContactRemovalController {
	constructor(private readonly transactionsService: TransactionsService) {}

	@Auth("contacts:delete")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete(":id")
	async remove(
		@CurrentUser() user: AuthUser,
		@Param("id", ParseUUIDPipe) id: string
	): Promise<void> {
		await this.transactionsService.removeContact(user.id, id);
	}
}
