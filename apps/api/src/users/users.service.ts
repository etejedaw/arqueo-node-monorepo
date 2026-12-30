import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { HashingService } from "../common/hashing/hashing.service";
import { containsPersonalData } from "../common/passwords/password-policy";
import { InvalidPasswordLinkError } from "../password-links/password-links.errors";
import { PasswordLinksService } from "../password-links/password-links.service";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { User } from "./entities/user.entity";
import { PasswordChange } from "./interfaces/password-change.interface";
import { UserUpdate } from "./interfaces/user-update.interface";
import { UserScope } from "./types/user-scope.type";
import { UPDATABLE_FIELDS } from "./users.constants";
import {
	CurrentPasswordIncorrectError,
	EmailAlreadyInUseError,
	LastAdminError,
	PersonalPasswordError,
	UserNotFoundError
} from "./users.errors";

@Injectable()
export class UsersService {
	private readonly writeLock = { mode: "pessimistic_write" } as const;

	constructor(
		@InjectRepository(User)
		private readonly usersRepository: Repository<User>,
		private readonly hashingService: HashingService,
		private readonly passwordLinksService: PasswordLinksService
	) {}

	async create(
		manager: EntityManager,
		createUserDto: CreateUserDto
	): Promise<User> {
		await this.lockActiveAdmins(manager);
		const existing = await manager.findOne(User, {
			where: { email: createUserDto.email },
			withDeleted: true
		});
		if (existing) throw new EmailAlreadyInUseError(createUserDto.email);

		const user = manager.create(User, createUserDto);
		const inserted = await this.insertUnlessDuplicated(manager, user);
		if (!inserted) throw new EmailAlreadyInUseError(createUserDto.email);

		return user;
	}

	async findAll(scope: UserScope): Promise<User[]> {
		return await this.usersRepository.find({
			withDeleted: scope === "all"
		});
	}

	async findById(id: string, scope: UserScope): Promise<User> {
		const user = await this.usersRepository.findOne({
			where: { id },
			withDeleted: scope === "all"
		});
		if (!user) throw new UserNotFoundError(id);

		return user;
	}

	async hasActiveAdmin(): Promise<boolean> {
		return await this.usersRepository.existsBy({ isAdmin: true });
	}

	async findByEmail(email: string): Promise<User | null> {
		return await this.usersRepository.findOneBy({ email });
	}

	async updateProfile(
		id: string,
		updateProfileDto: UpdateProfileDto
	): Promise<User> {
		return await this.usersRepository.manager.transaction(async manager => {
			const { user } = await this.update(manager, id, updateProfileDto);

			return user;
		});
	}

	async update(
		manager: EntityManager,
		id: string,
		updateUserDto: UpdateUserDto
	): Promise<UserUpdate> {
		const activeAdmins = await this.lockActiveAdmins(manager);
		const user = await this.lockUser(manager, id, "active");
		if (updateUserDto.email && updateUserDto.email !== user.email) {
			const existing = await manager.findOne(User, {
				where: { email: updateUserDto.email },
				withDeleted: true
			});
			if (existing) throw new EmailAlreadyInUseError(updateUserDto.email);

			user.previousEmails = [
				...new Set([...user.previousEmails, user.email])
			];
		}
		if (updateUserDto.isAdmin === false)
			this.assertAnotherAdminRemains(activeAdmins, user);

		const changedFields = UPDATABLE_FIELDS.filter(
			field =>
				updateUserDto[field] !== undefined &&
				updateUserDto[field] !== user[field]
		);
		manager.merge(User, user, updateUserDto);
		await manager.save(user);
		if (changedFields.includes("email"))
			await this.passwordLinksService.revokeAll(manager, id);

		return {
			user: await this.lockUser(manager, id, "active"),
			changedFields
		};
	}

	async updatePassword(
		manager: EntityManager,
		id: string,
		password: string
	): Promise<User> {
		await this.lockActiveAdmins(manager);
		const user = await this.lockUser(manager, id, "active");
		await this.storePassword(manager, id, password);

		return user;
	}

	async changePassword(
		manager: EntityManager,
		id: string,
		{ currentPassword, password }: PasswordChange
	): Promise<void> {
		const user = await this.lockUser(manager, id, "active");
		if (!(await this.hashingService.verify(currentPassword, user.password)))
			throw new CurrentPasswordIncorrectError();

		await this.storeOwnPassword(manager, user, password);
	}

	async recoverPassword(
		manager: EntityManager,
		token: string,
		password: string
	): Promise<User> {
		const user = await this.lockLinkOwner(manager, token);
		await this.storeOwnPassword(manager, user, password);

		return user;
	}

	async lockByEmail(
		manager: EntityManager,
		email: string
	): Promise<User | null> {
		return await manager.findOne(User, {
			where: { email },
			lock: this.writeLock
		});
	}

	async remove(manager: EntityManager, id: string): Promise<boolean> {
		const activeAdmins = await this.lockActiveAdmins(manager);
		const user = await this.lockUser(manager, id, "all");
		if (user.deletedAt) return false;

		this.assertAnotherAdminRemains(activeAdmins, user);
		await manager.softDelete(User, id);
		await this.passwordLinksService.revokeAll(manager, id);

		return true;
	}

	async reactivate(manager: EntityManager, id: string): Promise<boolean> {
		await this.lockActiveAdmins(manager);
		const user = await this.lockUser(manager, id, "all");
		if (!user.deletedAt) return false;

		await manager.restore(User, id);

		return true;
	}

	async lockForDeletion(manager: EntityManager, id: string): Promise<User> {
		const activeAdmins = await this.lockActiveAdmins(manager);
		const user = await this.lockUser(manager, id, "all");
		this.assertAnotherAdminRemains(activeAdmins, user);

		return user;
	}

	async delete(manager: EntityManager, id: string): Promise<void> {
		await this.lockForDeletion(manager, id);
		await manager.delete(User, id);
	}

	private async lockLinkOwner(
		manager: EntityManager,
		token: string
	): Promise<User> {
		const ownerId = await this.passwordLinksService.findOwnerId(
			manager,
			token
		);
		const user =
			ownerId &&
			(await manager.findOne(User, {
				where: { id: ownerId },
				lock: this.writeLock
			}));
		const isStillValid =
			(await this.passwordLinksService.findOwnerId(manager, token)) !==
			null;
		if (!user || !isStillValid) throw new InvalidPasswordLinkError();

		return user;
	}

	private async storeOwnPassword(
		manager: EntityManager,
		user: User,
		password: string
	): Promise<void> {
		if (containsPersonalData(password, user))
			throw new PersonalPasswordError();

		await this.storePassword(
			manager,
			user.id,
			await this.hashingService.hash(password)
		);
	}

	private async storePassword(
		manager: EntityManager,
		id: string,
		hashedPassword: string
	): Promise<void> {
		await manager.update(User, id, {
			password: hashedPassword,
			passwordChangedAt: () => "CURRENT_TIMESTAMP"
		});
		await this.passwordLinksService.revokeAll(manager, id);
	}

	private async lockActiveAdmins(manager: EntityManager): Promise<User[]> {
		return await manager.find(User, {
			where: { isAdmin: true },
			order: { id: "ASC" },
			lock: this.writeLock
		});
	}

	private async lockUser(
		manager: EntityManager,
		id: string,
		scope: UserScope
	): Promise<User> {
		const user = await manager.findOne(User, {
			where: { id },
			withDeleted: scope === "all",
			lock: this.writeLock
		});
		if (!user) throw new UserNotFoundError(id);

		return user;
	}

	private assertAnotherAdminRemains(activeAdmins: User[], user: User): void {
		const isActiveAdmin = activeAdmins.some(admin => admin.id === user.id);
		if (isActiveAdmin && activeAdmins.length === 1)
			throw new LastAdminError(user.id);
	}

	private async insertUnlessDuplicated(
		manager: EntityManager,
		user: User
	): Promise<boolean> {
		const result = await manager
			.createQueryBuilder()
			.insert()
			.into(User)
			.values(user)
			.orIgnore()
			.execute();

		return (result.raw as unknown[]).length > 0;
	}
}
