import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";

import { UserEmailChangedError } from "../../src/admin/admin.errors";
import { AdminService } from "../../src/admin/admin.service";
import { GeneratePasswordService } from "../../src/admin/generate-password.service";
import { HashingService } from "../../src/common/hashing/hashing.service";
import { PasswordLinksService } from "../../src/password-links/password-links.service";
import { SecurityLogService } from "../../src/security-log/security-log.service";
import { User } from "../../src/users/entities/user.entity";
import {
	LastAdminError,
	UserNotFoundError
} from "../../src/users/users.errors";
import { UsersService } from "../../src/users/users.service";

const USER_ID = "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11";
const TIMESTAMP = new Date("2026-09-01T12:00:00.000Z");
const GENERATED_PASSWORD = "aK7#mPq2wXz9R-t";
const PERFORMER = {
	adminId: "b7e4d0c2-1a3f-4e5b-8c6d-9f0a1b2c3d44",
	origin: { ip: "203.0.113.10", userAgent: "Mozilla/5.0" }
};
const LINK = { kind: "reset", token: "token", expiresInHours: 24 } as const;
const HASHED_PASSWORD = "$2b$12$hashed";

function buildUser(overrides: Partial<User> = {}): User {
	return Object.assign(new User(), {
		id: USER_ID,
		name: "Ada Lovelace",
		email: "ada@arqueo.local",
		password: HASHED_PASSWORD,
		isAdmin: false,
		createdAt: TIMESTAMP,
		updatedAt: TIMESTAMP,
		deletedAt: null,
		...overrides
	});
}

function createUsersServiceMock() {
	return {
		create: jest.fn(),
		findAll: jest.fn(),
		findById: jest.fn(),
		update: jest.fn(),
		updatePassword: jest.fn(),
		remove: jest.fn(),
		reactivate: jest.fn(),
		lockForDeletion: jest.fn(),
		delete: jest.fn()
	};
}

describe("AdminService", () => {
	let service: AdminService;
	let usersService: ReturnType<typeof createUsersServiceMock>;
	let generatePasswordService: { generatePassword: jest.Mock };
	let hashingService: { hash: jest.Mock };
	let passwordLinksService: { draft: jest.Mock; save: jest.Mock };
	let securityLogService: { record: jest.Mock; erasePerson: jest.Mock };
	const manager = {};

	function expectRecorded(event: object): void {
		expect(securityLogService.record).toHaveBeenCalledTimes(1);
		expect(securityLogService.record).toHaveBeenCalledWith(manager, {
			userId: USER_ID,
			actorId: PERFORMER.adminId,
			origin: PERFORMER.origin,
			changedFields: undefined,
			...event
		});
	}

	beforeEach(async () => {
		usersService = createUsersServiceMock();
		generatePasswordService = {
			generatePassword: jest.fn().mockReturnValue(GENERATED_PASSWORD)
		};
		hashingService = { hash: jest.fn().mockResolvedValue(HASHED_PASSWORD) };
		passwordLinksService = {
			draft: jest.fn().mockReturnValue(LINK),
			save: jest.fn()
		};
		securityLogService = { record: jest.fn(), erasePerson: jest.fn() };

		const moduleRef = await Test.createTestingModule({
			providers: [
				AdminService,
				{ provide: UsersService, useValue: usersService },
				{
					provide: GeneratePasswordService,
					useValue: generatePasswordService
				},
				{ provide: HashingService, useValue: hashingService },
				{
					provide: PasswordLinksService,
					useValue: passwordLinksService
				},
				{ provide: SecurityLogService, useValue: securityLogService },
				{
					provide: DataSource,
					useValue: {
						transaction: (
							work: (transaction: object) => Promise<unknown>
						) => work(manager)
					}
				}
			]
		}).compile();

		service = moduleRef.get(AdminService);
	});

	describe("create", () => {
		const input = {
			name: "Ada Lovelace",
			email: "ada@arqueo.local",
			isAdmin: false
		};

		it("creates the user with the hash of a generated password", async () => {
			usersService.create.mockResolvedValue(buildUser());

			await service.create(input, PERFORMER);

			expect(hashingService.hash).toHaveBeenCalledWith(
				GENERATED_PASSWORD
			);
			expect(usersService.create).toHaveBeenCalledWith(manager, {
				name: input.name,
				email: input.email,
				password: HASHED_PASSWORD,
				isAdmin: input.isAdmin
			});
			expect(
				generatePasswordService.generatePassword
			).toHaveBeenCalledWith({ name: input.name, email: input.email });
			expectRecorded({ type: "user_created" });
		});

		it("returns the created user together with the plain generated password", async () => {
			const user = buildUser();
			usersService.create.mockResolvedValue(user);

			await expect(service.create(input, PERFORMER)).resolves.toEqual({
				user,
				password: GENERATED_PASSWORD
			});
		});

		it("logs nothing when nobody performs it, as with the initial admin", async () => {
			usersService.create.mockResolvedValue(buildUser());

			await service.create(input, null);

			expect(securityLogService.record).not.toHaveBeenCalled();
		});

		it("rethrows any error from the users service untouched", async () => {
			const error = new Error("connection lost");
			usersService.create.mockRejectedValue(error);

			await expect(service.create(input, PERFORMER)).rejects.toBe(error);
		});
	});

	describe("resetPassword", () => {
		it("stores the hash of a generated password and returns the plain one", async () => {
			usersService.findById.mockResolvedValue(buildUser());
			usersService.updatePassword.mockResolvedValue(undefined);

			await expect(
				service.resetPassword(USER_ID, PERFORMER)
			).resolves.toBe(GENERATED_PASSWORD);
			expect(hashingService.hash).toHaveBeenCalledWith(
				GENERATED_PASSWORD
			);
			expect(usersService.updatePassword).toHaveBeenCalledWith(
				manager,
				USER_ID,
				HASHED_PASSWORD
			);
			expectRecorded({ type: "password_reset" });
		});

		it("rethrows UserNotFoundError from the users service untouched", async () => {
			const error = new UserNotFoundError(USER_ID);
			usersService.findById.mockRejectedValue(error);

			await expect(
				service.resetPassword(USER_ID, PERFORMER)
			).rejects.toBe(error);
		});
	});

	describe("preparePasswordLink", () => {
		it("changes nothing: the email still has to be sent", async () => {
			const user = buildUser();
			usersService.findById.mockResolvedValue(user);

			await expect(service.preparePasswordLink(USER_ID)).resolves.toEqual(
				{ user, link: LINK }
			);
			expect(usersService.findById).toHaveBeenCalledWith(
				USER_ID,
				"active"
			);
			expect(usersService.updatePassword).not.toHaveBeenCalled();
			expect(passwordLinksService.save).not.toHaveBeenCalled();
		});
	});

	describe("resetPasswordWithLink", () => {
		it("replaces the password with an unknown one before saving the link, which the change would revoke", async () => {
			const user = buildUser();
			usersService.updatePassword.mockResolvedValue(user);

			await service.resetPasswordWithLink(
				{ user, link: LINK },
				PERFORMER
			);

			expect(usersService.updatePassword).toHaveBeenCalledWith(
				manager,
				USER_ID,
				HASHED_PASSWORD
			);
			expect(passwordLinksService.save).toHaveBeenCalledWith(
				manager,
				USER_ID,
				LINK
			);
			expect(
				usersService.updatePassword.mock.invocationCallOrder[0]
			).toBeLessThan(
				passwordLinksService.save.mock.invocationCallOrder[0]
			);
			expectRecorded({ type: "password_reset" });
		});

		it("rejects the link when the email changed after it was sent", async () => {
			usersService.updatePassword.mockResolvedValue(
				buildUser({ email: "other@arqueo.local" })
			);

			await expect(
				service.resetPasswordWithLink(
					{ user: buildUser(), link: LINK },
					PERFORMER
				)
			).rejects.toBeInstanceOf(UserEmailChangedError);
			expect(passwordLinksService.save).not.toHaveBeenCalled();
		});
	});

	describe("findAllUsers", () => {
		it("returns every user, including the deactivated ones", async () => {
			const users = [buildUser(), buildUser({ deletedAt: TIMESTAMP })];
			usersService.findAll.mockResolvedValue(users);

			await expect(service.findAllUsers()).resolves.toBe(users);
			expect(usersService.findAll).toHaveBeenCalledWith("all");
		});
	});

	describe("findUser", () => {
		it("returns the user with the given id, even when deactivated", async () => {
			const user = buildUser({ deletedAt: TIMESTAMP });
			usersService.findById.mockResolvedValue(user);

			await expect(service.findUser(USER_ID)).resolves.toBe(user);
			expect(usersService.findById).toHaveBeenCalledWith(USER_ID, "all");
		});
	});

	describe("updateUser", () => {
		it("applies the changes, logs which fields changed and returns the updated user", async () => {
			const updated = buildUser({ name: "Ada King", isAdmin: true });
			usersService.update.mockResolvedValue({
				user: updated,
				changedFields: ["name", "isAdmin"]
			});

			await expect(
				service.updateUser(
					USER_ID,
					{ name: "Ada King", isAdmin: true },
					PERFORMER
				)
			).resolves.toBe(updated);
			expect(usersService.update).toHaveBeenCalledWith(manager, USER_ID, {
				name: "Ada King",
				isAdmin: true
			});
			expectRecorded({
				type: "user_updated",
				changedFields: ["name", "role"]
			});
		});

		it("logs nothing when no field changed", async () => {
			usersService.update.mockResolvedValue({
				user: buildUser(),
				changedFields: []
			});

			await service.updateUser(USER_ID, {}, PERFORMER);

			expect(securityLogService.record).not.toHaveBeenCalled();
		});

		it("rethrows LastAdminError from the users service untouched", async () => {
			const error = new LastAdminError(USER_ID);
			usersService.update.mockRejectedValue(error);

			await expect(
				service.updateUser(USER_ID, { isAdmin: false }, PERFORMER)
			).rejects.toBe(error);
			expect(securityLogService.record).not.toHaveBeenCalled();
		});
	});

	describe("deactivateUser and activateUser", () => {
		it("log the change once it happens", async () => {
			usersService.remove.mockResolvedValue(true);

			await service.deactivateUser(USER_ID, PERFORMER);

			expect(usersService.remove).toHaveBeenCalledWith(manager, USER_ID);
			expectRecorded({ type: "user_deactivated" });

			securityLogService.record.mockClear();
			usersService.reactivate.mockResolvedValue(true);

			await service.activateUser(USER_ID, PERFORMER);

			expect(usersService.reactivate).toHaveBeenCalledWith(
				manager,
				USER_ID
			);
			expectRecorded({ type: "user_reactivated" });
		});

		it("log nothing when the user already was that way", async () => {
			usersService.remove.mockResolvedValue(false);
			usersService.reactivate.mockResolvedValue(false);

			await service.deactivateUser(USER_ID, PERFORMER);
			await service.activateUser(USER_ID, PERFORMER);

			expect(securityLogService.record).not.toHaveBeenCalled();
		});
	});

	describe("deleteUser", () => {
		it("erases the traces of the person before deleting them, and logs it without saying who it was", async () => {
			const user = buildUser();
			usersService.lockForDeletion.mockResolvedValue(user);

			await service.deleteUser(USER_ID, PERFORMER);

			expect(securityLogService.erasePerson).toHaveBeenCalledWith(
				manager,
				user
			);
			expect(usersService.delete).toHaveBeenCalledWith(manager, USER_ID);
			expect(
				securityLogService.erasePerson.mock.invocationCallOrder[0]
			).toBeLessThan(usersService.delete.mock.invocationCallOrder[0]);
			expectRecorded({ type: "user_deleted", userId: null });
		});

		it("erases nothing when the user cannot be deleted", async () => {
			const error = new LastAdminError(USER_ID);
			usersService.lockForDeletion.mockRejectedValue(error);

			await expect(service.deleteUser(USER_ID, PERFORMER)).rejects.toBe(
				error
			);
			expect(securityLogService.erasePerson).not.toHaveBeenCalled();
		});
	});
});
