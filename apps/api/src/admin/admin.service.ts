import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { HashingService } from "../common/hashing/hashing.service";
import { SecurityLogService } from "../security-log/security-log.service";
import type { ChangedField } from "../security-log/types/changed-field.type";
import type { SecurityEventType } from "../security-log/types/security-event-type.type";
import { User } from "../users/entities/user.entity";
import { UsersService } from "../users/users.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { GeneratePasswordService } from "./generate-password.service";
import type { AdminPerformer } from "./interfaces/admin-performer.interface";
import { CreatedUser } from "./interfaces/created-user.interface";

@Injectable()
export class AdminService {
	constructor(
		private readonly usersService: UsersService,
		private readonly generatePasswordService: GeneratePasswordService,
		private readonly hashingService: HashingService,
		private readonly securityLogService: SecurityLogService,
		private readonly dataSource: DataSource
	) {}

	async create(
		{ name, email, isAdmin }: CreateUserDto,
		performer: AdminPerformer | null
	): Promise<CreatedUser> {
		const password = this.generatePasswordService.generatePassword({
			name,
			email
		});
		const hashedPassword = await this.hashingService.hash(password);

		return await this.dataSource.transaction(async manager => {
			const user = await this.usersService.create(manager, {
				name,
				email,
				password: hashedPassword,
				isAdmin
			});
			if (performer)
				await this.record(manager, "user_created", user.id, performer);

			return { user, password };
		});
	}

	async resetPassword(
		id: string,
		performer: AdminPerformer
	): Promise<string> {
		const user = await this.usersService.findById(id, "active");
		const password = this.generatePasswordService.generatePassword(user);
		const hashedPassword = await this.hashingService.hash(password);

		await this.dataSource.transaction(async manager => {
			await this.usersService.updatePassword(manager, id, hashedPassword);
			await this.record(manager, "password_reset", id, performer);
		});

		return password;
	}

	async findAllUsers(): Promise<User[]> {
		return await this.usersService.findAll("all");
	}

	async findUser(id: string): Promise<User> {
		return await this.usersService.findById(id, "all");
	}

	async updateUser(
		id: string,
		updateUserDto: UpdateUserDto,
		performer: AdminPerformer
	): Promise<User> {
		return await this.dataSource.transaction(async manager => {
			const { user, changedFields } = await this.usersService.update(
				manager,
				id,
				updateUserDto
			);
			if (changedFields.length > 0)
				await this.record(
					manager,
					"user_updated",
					id,
					performer,
					changedFields.map(field =>
						field === "isAdmin" ? "role" : field
					)
				);

			return user;
		});
	}

	async deactivateUser(id: string, performer: AdminPerformer): Promise<void> {
		await this.dataSource.transaction(async manager => {
			if (await this.usersService.remove(manager, id))
				await this.record(manager, "user_deactivated", id, performer);
		});
	}

	async activateUser(id: string, performer: AdminPerformer): Promise<void> {
		await this.dataSource.transaction(async manager => {
			if (await this.usersService.reactivate(manager, id))
				await this.record(manager, "user_reactivated", id, performer);
		});
	}

	async deleteUser(id: string, performer: AdminPerformer): Promise<void> {
		await this.dataSource.transaction(async manager => {
			const user = await this.usersService.lockForDeletion(manager, id);
			await this.securityLogService.erasePerson(manager, user);
			await this.usersService.delete(manager, id);
			await this.record(manager, "user_deleted", null, performer);
		});
	}

	private async record(
		manager: EntityManager,
		type: SecurityEventType,
		userId: string | null,
		{ adminId, origin }: AdminPerformer,
		changedFields?: ChangedField[]
	): Promise<void> {
		await this.securityLogService.record(manager, {
			type,
			userId,
			actorId: adminId,
			origin,
			changedFields
		});
	}
}
