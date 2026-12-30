import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Patch,
	Post
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { RequestOrigin } from "../common/client-origin/request-origin.decorator";
import { Serialize } from "../common/decorators/serialize.decorator";
import { MailService } from "../mail/mail.service";
import { PasswordLinksService } from "../password-links/password-links.service";
import { User } from "../users/entities/user.entity";
import { AdminService } from "./admin.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import type { AdminPerformer } from "./interfaces/admin-performer.interface";
import { EmailedPasswordLink } from "./interfaces/emailed-password-link.interface";
import { GeneratedPassword } from "./interfaces/generated-password.interface";
import { CreatedUserResponse } from "./responses/created-user.response";
import { UserResponse } from "./responses/user.response";

@Controller("admin/users")
export class AdminController {
	constructor(
		private readonly adminService: AdminService,
		private readonly passwordLinksService: PasswordLinksService,
		private readonly mailService: MailService
	) {}

	@Auth("users:create")
	@Serialize(CreatedUserResponse)
	@Post()
	async create(
		@Body() createUserDto: CreateUserDto,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<CreatedUserResponse> {
		const { user, password } = await this.adminService.create(
			createUserDto,
			{ adminId, origin }
		);

		return {
			id: user.id,
			name: user.name,
			email: user.email,
			isAdmin: user.isAdmin,
			password
		};
	}

	@Auth("users:read")
	@Serialize(UserResponse)
	@Get()
	async findAll(): Promise<User[]> {
		return await this.adminService.findAllUsers();
	}

	@Auth("users:read")
	@Serialize(UserResponse)
	@Get(":id")
	async findUser(@Param("id", ParseUUIDPipe) id: string): Promise<User> {
		return await this.adminService.findUser(id);
	}

	@Auth("users:update")
	@Serialize(UserResponse)
	@Patch(":id")
	async updateUser(
		@Param("id", ParseUUIDPipe) id: string,
		@Body() updateUserDto: UpdateUserDto,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<User> {
		return await this.adminService.updateUser(id, updateUserDto, {
			adminId,
			origin
		});
	}

	@Auth("users:update")
	@HttpCode(HttpStatus.OK)
	@Post(":id/reset-password")
	async resetPassword(
		@Param("id", ParseUUIDPipe) id: string,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<GeneratedPassword | EmailedPasswordLink> {
		const performer = { adminId, origin };
		if (this.mailService.isConfigured)
			return await this.emailPasswordLink(id, performer);

		return {
			password: await this.adminService.resetPassword(id, performer)
		};
	}

	@Auth("users:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Patch(":id/deactivate")
	async deactivateUser(
		@Param("id", ParseUUIDPipe) id: string,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<void> {
		await this.adminService.deactivateUser(id, { adminId, origin });
	}

	@Auth("users:update")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Patch(":id/reactivate")
	async activateUser(
		@Param("id", ParseUUIDPipe) id: string,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<void> {
		await this.adminService.activateUser(id, { adminId, origin });
	}

	@Auth("users:delete")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete(":id")
	async deleteUser(
		@Param("id", ParseUUIDPipe) id: string,
		@CurrentUser() { id: adminId }: AuthUser,
		@RequestOrigin() origin: ClientOrigin
	): Promise<void> {
		await this.adminService.deleteUser(id, { adminId, origin });
	}

	private async emailPasswordLink(
		id: string,
		performer: AdminPerformer
	): Promise<EmailedPasswordLink> {
		const delivery = await this.adminService.preparePasswordLink(id);
		const { user, link } = delivery;

		await this.mailService.sendBranded(
			user.email,
			this.passwordLinksService.composeEmail(link, user.name)
		);
		await this.adminService.resetPasswordWithLink(delivery, performer);

		return { emailedTo: user.email, expiresInHours: link.expiresInHours };
	}
}
