import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, In, QueryFailedError, Repository } from "typeorm";

import { FOREIGN_KEY_VIOLATION } from "./contacts.constants";
import {
	ContactEmailAlreadyInUseError,
	ContactInUseError,
	ContactNotFoundError,
	ContactStillActiveError
} from "./contacts.errors";
import { CreateContactDto } from "./dto/create-contact.dto";
import { UpdateContactDto } from "./dto/update-contact.dto";
import { Contact } from "./entities/contact.entity";
import { sortByName } from "./helpers/sort-by-name.helper";
import type { ContactScope } from "./types/contact-scope.type";

@Injectable()
export class ContactsService {
	constructor(
		@InjectRepository(Contact)
		private readonly contactsRepository: Repository<Contact>
	) {}

	async findAll(
		userId: string,
		scope: ContactScope = "active",
		manager: EntityManager = this.contactsRepository.manager
	): Promise<Contact[]> {
		const contacts = await manager.find(Contact, {
			where: { ownerUserId: userId },
			withDeleted: scope === "all"
		});

		return sortByName(contacts);
	}

	async findOne(
		userId: string,
		id: string,
		manager: EntityManager = this.contactsRepository.manager
	): Promise<Contact> {
		const contact = await manager.findOne(Contact, {
			where: { id, ownerUserId: userId },
			withDeleted: true
		});
		if (!contact) throw new ContactNotFoundError(id);

		return contact;
	}

	async create(
		userId: string,
		createContactDto: CreateContactDto
	): Promise<Contact> {
		const { name, alias = null, email = null } = createContactDto;

		return await this.contactsRepository.manager.transaction(
			async manager => {
				if (email) {
					await this.lockOwnerEmails(manager, userId);
					await this.assertEmailIsFree(manager, userId, email);
				}

				return await manager.save(
					manager.create(Contact, {
						name,
						alias,
						email,
						ownerUserId: userId
					})
				);
			}
		);
	}

	async update(
		userId: string,
		id: string,
		updateContactDto: UpdateContactDto
	): Promise<Contact> {
		return await this.contactsRepository.manager.transaction(
			async manager => {
				const { email } = updateContactDto;
				if (email) await this.lockOwnerEmails(manager, userId);

				const contact = await this.lockForUpdate(
					manager,
					userId,
					id,
					"active"
				);
				if (email && email !== contact.email)
					await this.assertEmailIsFree(manager, userId, email);
				if (email !== undefined && email !== contact.email)
					contact.sharedByEmail = false;

				manager.merge(Contact, contact, updateContactDto);

				return await manager.save(contact);
			}
		);
	}

	async deactivate(userId: string, id: string): Promise<void> {
		await this.contactsRepository.manager.transaction(async manager => {
			const contact = await this.lockForUpdate(
				manager,
				userId,
				id,
				"all"
			);
			if (!contact.deletedAt) await manager.softDelete(Contact, { id });
		});
	}

	async reactivate(userId: string, id: string): Promise<void> {
		await this.contactsRepository.manager.transaction(async manager => {
			const contact = await this.lockForUpdate(
				manager,
				userId,
				id,
				"all"
			);
			if (contact.deletedAt) await manager.restore(Contact, { id });
		});
	}

	async delete(
		userId: string,
		id: string,
		manager: EntityManager
	): Promise<void> {
		const contact = await this.lockForUpdate(manager, userId, id, "all");
		if (!contact.deletedAt) throw new ContactStillActiveError(id);

		await manager.delete(Contact, { id });
		await this.assertUnused(manager, id);
	}

	async findActiveForShare(
		manager: EntityManager,
		userId: string,
		ids: string[]
	): Promise<Contact[]> {
		if (ids.length === 0) return [];

		await manager.findOne("User", {
			where: { id: userId },
			lock: { mode: "for_key_share" }
		});

		return await manager.find(Contact, {
			where: { id: In(ids), ownerUserId: userId },
			order: { id: "ASC" },
			lock: { mode: "pessimistic_read" }
		});
	}

	async lockAssignable(
		manager: EntityManager,
		userId: string,
		id: string
	): Promise<Contact> {
		const contacts = await this.findActiveForShare(manager, userId, [id]);
		const contact = contacts.at(0);
		if (!contact) throw new ContactNotFoundError(id);

		return contact;
	}

	async lockForHistory(
		manager: EntityManager,
		userId: string,
		id: string
	): Promise<void> {
		await manager.findOne("User", {
			where: { id: userId },
			withDeleted: true,
			lock: { mode: "for_key_share" }
		});
		const contact = await manager.findOne(Contact, {
			where: { id, ownerUserId: userId },
			withDeleted: true,
			lock: { mode: "for_no_key_update" }
		});
		if (!contact) throw new ContactNotFoundError(id);
	}

	private async lockOwnerEmails(
		manager: EntityManager,
		userId: string
	): Promise<void> {
		await manager.findOne("User", {
			where: { id: userId },
			lock: { mode: "for_no_key_update" }
		});
	}

	private async assertEmailIsFree(
		manager: EntityManager,
		userId: string,
		email: string
	): Promise<void> {
		const existing = await manager.findOne(Contact, {
			where: { ownerUserId: userId, email },
			withDeleted: true
		});
		if (existing) throw new ContactEmailAlreadyInUseError(email);
	}

	private async assertUnused(
		manager: EntityManager,
		id: string
	): Promise<void> {
		try {
			await manager.query("SET CONSTRAINTS ALL IMMEDIATE");
		} catch (error) {
			if (
				error instanceof QueryFailedError &&
				(error.driverError as { code?: string }).code ===
					FOREIGN_KEY_VIOLATION
			)
				throw new ContactInUseError(id);

			throw error;
		}
	}

	private async lockForUpdate(
		manager: EntityManager,
		userId: string,
		id: string,
		scope: ContactScope
	): Promise<Contact> {
		const contact = await manager.findOne(Contact, {
			where: { id, ownerUserId: userId },
			withDeleted: scope === "all",
			lock: { mode: "pessimistic_write" }
		});
		if (!contact) throw new ContactNotFoundError(id);

		return contact;
	}
}
