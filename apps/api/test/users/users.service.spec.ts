import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import type { EntityManager } from "typeorm";

import { HashingService } from "../../src/common/hashing/hashing.service";
import { InvalidPasswordLinkError } from "../../src/password-links/password-links.errors";
import { PasswordLinksService } from "../../src/password-links/password-links.service";
import { CreateUserDto } from "../../src/users/dto/create-user.dto";
import { User } from "../../src/users/entities/user.entity";
import {
	CurrentPasswordIncorrectError,
	EmailAlreadyInUseError,
	LastAdminError,
	PersonalPasswordError,
	UserNotFoundError
} from "../../src/users/users.errors";
import { UsersService } from "../../src/users/users.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const OTHER_ADMIN_ID = "b7e4d0c2-1a3f-4e5b-8c6d-9f0a1b2c3d44";
const TIMESTAMP = new Date("2026-09-01T12:00:00.000Z");
const WRITE_LOCK = { mode: "pessimistic_write" };

function buildUser(overrides: Partial<User> = {}): User {
	return Object.assign(new User(), {
		id: USER_ID,
		name: "Ada Lovelace",
		email: "ada@arqueo.local",
		previousEmails: [],
		password: "hashed-password",
		isAdmin: false,
		createdAt: TIMESTAMP,
		updatedAt: TIMESTAMP,
		deletedAt: null,
		...overrides
	});
}

function buildOtherAdmin(): User {
	return buildUser({
		id: OTHER_ADMIN_ID,
		email: "grace@arqueo.local",
		isAdmin: true
	});
}

function createManagerMock() {
	const insertBuilder = createInsertBuilderMock();

	return {
		insertBuilder,
		createQueryBuilder: jest.fn(() => insertBuilder),
		create: jest.fn(),
		restore: jest.fn(),
		find: jest.fn(),
		findOne: jest.fn(),
		merge: jest.fn(),
		save: jest.fn(),
		update: jest.fn(),
		softDelete: jest.fn(),
		delete: jest.fn().mockResolvedValue({ raw: [], affected: 1 })
	};
}

type ManagerMock = ReturnType<typeof createManagerMock>;

interface InsertBuilderMock {
	insert: jest.Mock<InsertBuilderMock>;
	into: jest.Mock<InsertBuilderMock>;
	values: jest.Mock<InsertBuilderMock>;
	orIgnore: jest.Mock<InsertBuilderMock>;
	execute: jest.Mock<Promise<{ raw: unknown[] }>>;
}

function createInsertBuilderMock(): InsertBuilderMock {
	const builder: InsertBuilderMock = {
		insert: jest.fn(() => builder),
		into: jest.fn(() => builder),
		values: jest.fn(() => builder),
		orIgnore: jest.fn(() => builder),
		execute: jest.fn(() => Promise.resolve({ raw: [{ id: USER_ID }] }))
	};

	return builder;
}

function createRepositoryMock(manager: ManagerMock) {
	return {
		find: jest.fn(),
		findOne: jest.fn(),
		findOneBy: jest.fn(),
		existsBy: jest.fn(),
		manager: {
			transaction: jest.fn(
				(work: (entityManager: ManagerMock) => Promise<unknown>) =>
					work(manager)
			)
		}
	};
}

describe("UsersService", () => {
	let service: UsersService;
	let manager: ManagerMock;
	let entityManager: EntityManager;
	let repository: ReturnType<typeof createRepositoryMock>;
	let hashingService: { hash: jest.Mock; verify: jest.Mock };
	let passwordLinksService: { findOwnerId: jest.Mock; revokeAll: jest.Mock };

	function givenLockedRows(activeAdmins: User[], user: User | null): void {
		manager.find.mockResolvedValue(activeAdmins);
		manager.findOne.mockResolvedValue(user);
	}

	beforeEach(async () => {
		manager = createManagerMock();
		entityManager = manager as unknown as EntityManager;
		repository = createRepositoryMock(manager);
		hashingService = {
			hash: jest.fn().mockResolvedValue("new-hashed-password"),
			verify: jest.fn().mockResolvedValue(true)
		};
		passwordLinksService = {
			findOwnerId: jest.fn().mockResolvedValue(USER_ID),
			revokeAll: jest.fn()
		};

		const moduleRef = await Test.createTestingModule({
			providers: [
				UsersService,
				{ provide: getRepositoryToken(User), useValue: repository },
				{ provide: HashingService, useValue: hashingService },
				{
					provide: PasswordLinksService,
					useValue: passwordLinksService
				}
			]
		}).compile();

		service = moduleRef.get(UsersService);
	});

	describe("create", () => {
		const input: CreateUserDto = {
			name: "Ada Lovelace",
			email: "ada@arqueo.local",
			password: "hashed-password"
		};

		it("inserts the user when the email is free and returns it", async () => {
			const built = Object.assign(new User(), input);
			manager.findOne.mockResolvedValue(null);
			manager.create.mockReturnValue(built);

			await expect(service.create(entityManager, input)).resolves.toBe(
				built
			);
			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { email: input.email },
				withDeleted: true
			});
			expect(manager.create).toHaveBeenCalledWith(User, input);
			expect(manager.insertBuilder.values).toHaveBeenCalledWith(built);
			expect(manager.insertBuilder.orIgnore).toHaveBeenCalled();
		});

		it("throws EmailAlreadyInUseError when another request inserts the email first", async () => {
			manager.findOne.mockResolvedValue(null);
			manager.create.mockReturnValue(Object.assign(new User(), input));
			manager.insertBuilder.execute.mockResolvedValue({ raw: [] });

			await expect(
				service.create(entityManager, input)
			).rejects.toBeInstanceOf(EmailAlreadyInUseError);
		});

		it("throws EmailAlreadyInUseError without saving when an active user has the email", async () => {
			manager.findOne.mockResolvedValue(buildUser());

			const result = service.create(entityManager, input);

			await expect(result).rejects.toBeInstanceOf(EmailAlreadyInUseError);
			await expect(result).rejects.toMatchObject({ email: input.email });
			expect(manager.insertBuilder.execute).not.toHaveBeenCalled();
		});

		it("throws EmailAlreadyInUseError without saving when a deactivated user has the email", async () => {
			manager.findOne.mockResolvedValue(
				buildUser({ deletedAt: TIMESTAMP })
			);

			await expect(
				service.create(entityManager, input)
			).rejects.toBeInstanceOf(EmailAlreadyInUseError);
			expect(manager.insertBuilder.execute).not.toHaveBeenCalled();
		});

		it("rethrows any error from saving untouched", async () => {
			const error = new Error("connection lost");
			manager.findOne.mockResolvedValue(null);
			manager.create.mockReturnValue(Object.assign(new User(), input));
			manager.insertBuilder.execute.mockRejectedValue(error);

			await expect(service.create(entityManager, input)).rejects.toBe(
				error
			);
		});
	});

	describe("findAll", () => {
		it("returns only the active users when the scope is active", async () => {
			const users = [buildUser(), buildOtherAdmin()];
			repository.find.mockResolvedValue(users);

			await expect(service.findAll("active")).resolves.toBe(users);
			expect(repository.find).toHaveBeenCalledWith({
				withDeleted: false
			});
		});

		it("includes the deactivated users when the scope is all", async () => {
			const users = [buildUser(), buildOtherAdmin()];
			repository.find.mockResolvedValue(users);

			await expect(service.findAll("all")).resolves.toBe(users);
			expect(repository.find).toHaveBeenCalledWith({ withDeleted: true });
		});
	});

	describe("findById", () => {
		it("looks only among the active users when the scope is active", async () => {
			const user = buildUser();
			repository.findOne.mockResolvedValue(user);

			await expect(service.findById(USER_ID, "active")).resolves.toBe(
				user
			);
			expect(repository.findOne).toHaveBeenCalledWith({
				where: { id: USER_ID },
				withDeleted: false
			});
		});

		it("also finds a deactivated user when the scope is all", async () => {
			const user = buildUser({ deletedAt: TIMESTAMP });
			repository.findOne.mockResolvedValue(user);

			await expect(service.findById(USER_ID, "all")).resolves.toBe(user);
			expect(repository.findOne).toHaveBeenCalledWith({
				where: { id: USER_ID },
				withDeleted: true
			});
		});

		it("throws UserNotFoundError when no user has the given id", async () => {
			repository.findOne.mockResolvedValue(null);

			const result = service.findById(USER_ID, "all");

			await expect(result).rejects.toBeInstanceOf(UserNotFoundError);
			await expect(result).rejects.toMatchObject({ userId: USER_ID });
		});
	});

	describe("hasActiveAdmin", () => {
		it("returns true when an active admin exists", async () => {
			repository.existsBy.mockResolvedValue(true);

			await expect(service.hasActiveAdmin()).resolves.toBe(true);
			expect(repository.existsBy).toHaveBeenCalledWith({ isAdmin: true });
		});

		it("returns false when there is no active admin", async () => {
			repository.existsBy.mockResolvedValue(false);

			await expect(service.hasActiveAdmin()).resolves.toBe(false);
		});
	});

	describe("findByEmail", () => {
		it("returns the user with the given email", async () => {
			const user = buildUser();
			repository.findOneBy.mockResolvedValue(user);

			await expect(service.findByEmail(user.email)).resolves.toBe(user);
			expect(repository.findOneBy).toHaveBeenCalledWith({
				email: user.email
			});
		});

		it("returns null when no user has the given email", async () => {
			repository.findOneBy.mockResolvedValue(null);

			await expect(
				service.findByEmail("nobody@arqueo.local")
			).resolves.toBeNull();
		});
	});

	describe("update", () => {
		it("merges the changes and returns the reloaded user with the fields that really changed", async () => {
			const user = buildUser();
			const reloaded = buildUser({ name: "Ada King" });
			manager.find.mockResolvedValue([buildOtherAdmin()]);
			manager.findOne
				.mockResolvedValueOnce(user)
				.mockResolvedValueOnce(reloaded);

			await expect(
				service.update(entityManager, USER_ID, {
					name: "Ada King",
					email: user.email
				})
			).resolves.toEqual({ user: reloaded, changedFields: ["name"] });
			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { id: USER_ID },
				withDeleted: false,
				lock: WRITE_LOCK
			});
			expect(manager.merge).toHaveBeenCalledWith(User, user, {
				name: "Ada King",
				email: user.email
			});
			expect(manager.save).toHaveBeenCalledWith(user);
		});

		it("removes isAdmin from an admin when another active admin remains", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user, buildOtherAdmin()], user);

			await service.update(entityManager, USER_ID, { isAdmin: false });

			expect(manager.save).toHaveBeenCalledWith(user);
		});

		it("throws LastAdminError when removing isAdmin from the only active admin", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user], user);

			const result = service.update(entityManager, USER_ID, {
				isAdmin: false
			});

			await expect(result).rejects.toBeInstanceOf(LastAdminError);
			await expect(result).rejects.toMatchObject({ userId: USER_ID });
			expect(manager.save).not.toHaveBeenCalled();
		});

		it("lets the only active admin change other fields", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user], user);

			await service.update(entityManager, USER_ID, { name: "Ada King" });

			expect(manager.save).toHaveBeenCalledWith(user);
		});

		it("throws UserNotFoundError without saving when the user does not exist or is deactivated", async () => {
			givenLockedRows([buildOtherAdmin()], null);

			await expect(
				service.update(entityManager, USER_ID, { name: "Ada King" })
			).rejects.toBeInstanceOf(UserNotFoundError);
			expect(manager.save).not.toHaveBeenCalled();
		});

		it("changes the email when no other user has it", async () => {
			const user = buildUser();
			manager.find.mockResolvedValue([buildOtherAdmin()]);
			manager.findOne
				.mockResolvedValueOnce(user)
				.mockResolvedValueOnce(null)
				.mockResolvedValueOnce(user);

			await service.update(entityManager, USER_ID, {
				email: "ada.king@arqueo.local"
			});

			expect(manager.findOne).toHaveBeenNthCalledWith(2, User, {
				where: { email: "ada.king@arqueo.local" },
				withDeleted: true
			});
			expect(manager.save).toHaveBeenCalledWith(user);
		});

		it("remembers each previous email once", async () => {
			const user = buildUser({
				previousEmails: ["ada@arqueo.local", "ada.king@arqueo.local"]
			});
			manager.find.mockResolvedValue([buildOtherAdmin()]);
			manager.findOne
				.mockResolvedValueOnce(user)
				.mockResolvedValueOnce(null)
				.mockResolvedValueOnce(user);

			await service.update(entityManager, USER_ID, {
				email: "countess@arqueo.local"
			});

			expect(user.previousEmails).toEqual([
				"ada@arqueo.local",
				"ada.king@arqueo.local"
			]);
		});

		it("throws EmailAlreadyInUseError without saving when another user, even a deactivated one, has the email", async () => {
			const user = buildUser();
			manager.find.mockResolvedValue([buildOtherAdmin()]);
			manager.findOne.mockResolvedValueOnce(user).mockResolvedValueOnce(
				buildUser({
					id: OTHER_ADMIN_ID,
					email: "grace@arqueo.local",
					deletedAt: TIMESTAMP
				})
			);

			const result = service.update(entityManager, USER_ID, {
				email: "grace@arqueo.local"
			});

			await expect(result).rejects.toBeInstanceOf(EmailAlreadyInUseError);
			await expect(result).rejects.toMatchObject({
				email: "grace@arqueo.local"
			});
			expect(manager.save).not.toHaveBeenCalled();
		});

		it("does not look up the email when it is the user's current one", async () => {
			const user = buildUser();
			givenLockedRows([buildOtherAdmin()], user);

			await service.update(entityManager, USER_ID, {
				email: "ada@arqueo.local"
			});

			expect(manager.findOne).toHaveBeenCalledTimes(2);
			expect(manager.save).toHaveBeenCalledWith(user);
			expect(user.previousEmails).toEqual([]);
		});
	});

	describe("updateProfile", () => {
		it("updates inside a transaction and returns the user", async () => {
			const user = buildUser();
			givenLockedRows([buildOtherAdmin()], user);

			await expect(
				service.updateProfile(USER_ID, { name: "Ada King" })
			).resolves.toBe(user);
			expect(repository.manager.transaction).toHaveBeenCalledTimes(1);
		});
	});

	describe("updatePassword", () => {
		it("replaces the password of an active user with the given hash", async () => {
			manager.findOne.mockResolvedValue(buildUser());

			await service.updatePassword(
				entityManager,
				USER_ID,
				"new-hashed-password"
			);

			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { id: USER_ID },
				withDeleted: false,
				lock: WRITE_LOCK
			});
			expect(manager.update).toHaveBeenCalledWith(User, USER_ID, {
				password: "new-hashed-password",
				passwordChangedAt: expect.any(Function) as () => string
			});
		});

		it("stamps the change with the database clock, the same one that dates the refresh tokens", async () => {
			manager.findOne.mockResolvedValue(buildUser());

			await service.updatePassword(
				entityManager,
				USER_ID,
				"new-hashed-password"
			);

			const [[, , values]] = manager.update.mock.calls as [
				[unknown, string, { passwordChangedAt: () => string }]
			];
			expect(values.passwordChangedAt()).toBe("CURRENT_TIMESTAMP");
		});

		it("throws UserNotFoundError without updating when the user does not exist or is deactivated", async () => {
			manager.findOne.mockResolvedValue(null);

			await expect(
				service.updatePassword(
					entityManager,
					USER_ID,
					"new-hashed-password"
				)
			).rejects.toBeInstanceOf(UserNotFoundError);
			expect(manager.update).not.toHaveBeenCalled();
		});
	});

	describe("changePassword", () => {
		const change = {
			currentPassword: "OldPass123",
			password: "NewPass123"
		};

		function changePassword(): Promise<void> {
			return service.changePassword(entityManager, USER_ID, change);
		}

		it("compares the current password with the stored one of the locked active user and stores only the hash of the new one", async () => {
			manager.findOne.mockResolvedValue(buildUser());
			hashingService.verify.mockResolvedValue(true);

			await changePassword();

			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { id: USER_ID },
				withDeleted: false,
				lock: { mode: "pessimistic_write" }
			});
			expect(hashingService.verify).toHaveBeenCalledWith(
				change.currentPassword,
				buildUser().password
			);
			expect(hashingService.hash).toHaveBeenCalledWith(change.password);
			expect(manager.update).toHaveBeenCalledWith(User, USER_ID, {
				password: "new-hashed-password",
				passwordChangedAt: expect.any(Function) as () => string
			});
		});

		it.each(["Lovelace#2026", "x-LOVELACE-9y", "Ada.2026-pass"])(
			"throws PersonalPasswordError without updating when the new password %p contains the name or the email",
			async password => {
				manager.findOne.mockResolvedValue(buildUser());

				await expect(
					service.changePassword(entityManager, USER_ID, {
						currentPassword: change.currentPassword,
						password
					})
				).rejects.toBeInstanceOf(PersonalPasswordError);
				expect(manager.update).not.toHaveBeenCalled();
			}
		);

		it("throws CurrentPasswordIncorrectError without updating when the current password does not match", async () => {
			manager.findOne.mockResolvedValue(buildUser());
			hashingService.verify.mockResolvedValue(false);

			await expect(changePassword()).rejects.toBeInstanceOf(
				CurrentPasswordIncorrectError
			);
			expect(manager.update).not.toHaveBeenCalled();
		});

		it("throws UserNotFoundError without updating when the user does not exist or is deactivated", async () => {
			manager.findOne.mockResolvedValue(null);

			await expect(changePassword()).rejects.toBeInstanceOf(
				UserNotFoundError
			);
			expect(manager.update).not.toHaveBeenCalled();
		});
	});

	describe("recoverPassword", () => {
		function recoverPassword(password = "NewPass-123"): Promise<User> {
			return service.recoverPassword(entityManager, "token", password);
		}

		it("checks the link again once the user is locked, and revokes every link with the change", async () => {
			const user = buildUser();
			manager.findOne.mockResolvedValue(user);

			await expect(recoverPassword()).resolves.toBe(user);

			const [, checkedAgain] =
				passwordLinksService.findOwnerId.mock.invocationCallOrder;
			expect(checkedAgain).toBeGreaterThan(
				manager.findOne.mock.invocationCallOrder[0]
			);
			expect(hashingService.hash).toHaveBeenCalledWith("NewPass-123");
			expect(passwordLinksService.revokeAll).toHaveBeenCalledWith(
				entityManager,
				USER_ID
			);
		});

		it("rejects a link that another request used while it waited for the user", async () => {
			manager.findOne.mockResolvedValue(buildUser());
			passwordLinksService.findOwnerId
				.mockResolvedValueOnce(USER_ID)
				.mockResolvedValueOnce(null);

			await expect(recoverPassword()).rejects.toBeInstanceOf(
				InvalidPasswordLinkError
			);
			expect(manager.update).not.toHaveBeenCalled();
		});

		it("rejects the link of a deactivated user", async () => {
			manager.findOne.mockResolvedValue(null);

			await expect(recoverPassword()).rejects.toBeInstanceOf(
				InvalidPasswordLinkError
			);
		});

		it("keeps the links when the password has personal data", async () => {
			manager.findOne.mockResolvedValue(buildUser());

			await expect(
				recoverPassword("Lovelace#2026")
			).rejects.toBeInstanceOf(PersonalPasswordError);
			expect(passwordLinksService.revokeAll).not.toHaveBeenCalled();
		});
	});

	describe("remove", () => {
		it("locks the active admins before the user", async () => {
			givenLockedRows([buildOtherAdmin()], buildUser());

			await service.remove(entityManager, USER_ID);

			expect(manager.find).toHaveBeenCalledWith(User, {
				where: { isAdmin: true },
				order: { id: "ASC" },
				lock: WRITE_LOCK
			});
			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { id: USER_ID },
				withDeleted: true,
				lock: WRITE_LOCK
			});
			expect(manager.find.mock.invocationCallOrder[0]).toBeLessThan(
				manager.findOne.mock.invocationCallOrder[0]
			);
		});

		it("soft deletes a regular user and returns true", async () => {
			givenLockedRows([buildOtherAdmin()], buildUser());

			await expect(service.remove(entityManager, USER_ID)).resolves.toBe(
				true
			);
			expect(manager.softDelete).toHaveBeenCalledWith(User, USER_ID);
		});

		it("soft deletes an admin when another active admin remains", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user, buildOtherAdmin()], user);

			await expect(service.remove(entityManager, USER_ID)).resolves.toBe(
				true
			);
			expect(manager.softDelete).toHaveBeenCalledWith(User, USER_ID);
		});

		it("throws LastAdminError when the user is the only active admin", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user], user);

			await expect(
				service.remove(entityManager, USER_ID)
			).rejects.toBeInstanceOf(LastAdminError);
			expect(manager.softDelete).not.toHaveBeenCalled();
		});

		it("does nothing and returns false when the user is already deactivated", async () => {
			givenLockedRows(
				[buildOtherAdmin()],
				buildUser({ deletedAt: TIMESTAMP })
			);

			await expect(service.remove(entityManager, USER_ID)).resolves.toBe(
				false
			);
			expect(manager.softDelete).not.toHaveBeenCalled();
		});

		it("throws UserNotFoundError when the user does not exist", async () => {
			givenLockedRows([buildOtherAdmin()], null);

			await expect(
				service.remove(entityManager, USER_ID)
			).rejects.toBeInstanceOf(UserNotFoundError);
			expect(manager.softDelete).not.toHaveBeenCalled();
		});
	});

	describe("reactivate", () => {
		it("restores a deactivated user and returns true", async () => {
			manager.findOne.mockResolvedValue(
				buildUser({ deletedAt: TIMESTAMP })
			);

			await expect(
				service.reactivate(entityManager, USER_ID)
			).resolves.toBe(true);

			expect(manager.findOne).toHaveBeenCalledWith(User, {
				where: { id: USER_ID },
				withDeleted: true,
				lock: WRITE_LOCK
			});
			expect(manager.restore).toHaveBeenCalledWith(User, USER_ID);
		});

		it("does nothing and returns false when the user is already active", async () => {
			manager.findOne.mockResolvedValue(buildUser());

			await expect(
				service.reactivate(entityManager, USER_ID)
			).resolves.toBe(false);

			expect(manager.restore).not.toHaveBeenCalled();
		});

		it("throws UserNotFoundError when the user does not exist", async () => {
			manager.findOne.mockResolvedValue(null);

			await expect(
				service.reactivate(entityManager, USER_ID)
			).rejects.toBeInstanceOf(UserNotFoundError);
			expect(manager.restore).not.toHaveBeenCalled();
		});
	});

	describe("delete", () => {
		it("hard deletes a regular user", async () => {
			givenLockedRows([buildOtherAdmin()], buildUser());

			await service.delete(entityManager, USER_ID);

			expect(manager.delete).toHaveBeenCalledWith(User, USER_ID);
		});

		it("hard deletes a deactivated admin even when a single active admin remains", async () => {
			givenLockedRows(
				[buildOtherAdmin()],
				buildUser({ isAdmin: true, deletedAt: TIMESTAMP })
			);

			await service.delete(entityManager, USER_ID);

			expect(manager.delete).toHaveBeenCalledWith(User, USER_ID);
		});

		it("throws LastAdminError when the user is the only active admin", async () => {
			const user = buildUser({ isAdmin: true });
			givenLockedRows([user], user);

			await expect(
				service.delete(entityManager, USER_ID)
			).rejects.toBeInstanceOf(LastAdminError);
			expect(manager.delete).not.toHaveBeenCalled();
		});

		it("throws UserNotFoundError when the user does not exist", async () => {
			givenLockedRows([buildOtherAdmin()], null);

			await expect(
				service.delete(entityManager, USER_ID)
			).rejects.toBeInstanceOf(UserNotFoundError);
			expect(manager.delete).not.toHaveBeenCalled();
		});
	});
});
