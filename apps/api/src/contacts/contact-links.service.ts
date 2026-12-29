import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, Not, Repository } from "typeorm";

import {
	AccountAlreadyLinkedError,
	ContactAlreadyLinkedError,
	ContactNotFoundError,
	LinkedAccountNotFoundError,
	OwnAccountLinkError
} from "./contacts.errors";
import { Contact } from "./entities/contact.entity";
import type { ContactLink } from "./interfaces/contact-link.interface";
import type { LinkedContact } from "./interfaces/linked-contact.interface";
import type { ContactScope } from "./types/contact-scope.type";

@Injectable()
export class ContactLinksService {
	constructor(
		@InjectRepository(Contact)
		private readonly contactsRepository: Repository<Contact>
	) {}

	async findAll(ownerUserId: string): Promise<ContactLink[]> {
		const contacts = await this.contactsRepository.find({
			where: { ownerUserId, linkedUserId: Not(IsNull()) },
			order: { id: "ASC" },
			withDeleted: true
		});

		return contacts.flatMap(({ id, linkedUserId }) =>
			linkedUserId ? [{ contactId: id, userId: linkedUserId }] : []
		);
	}

	async findAllLinkedTo(userId: string): Promise<LinkedContact[]> {
		const contacts = await this.contactsRepository
			.createQueryBuilder("contact")
			.withDeleted()
			.innerJoin("contact.ownerUser", "owner")
			.addSelect(["owner.id", "owner.name"])
			.where("contact.linkedUserId = :userId", { userId })
			.andWhere("owner.deletedAt IS NULL")
			.andWhere("owner.isAdmin = true")
			.orderBy("owner.name", "ASC")
			.addOrderBy("contact.id", "ASC")
			.getMany();

		return contacts as LinkedContact[];
	}

	async link(
		ownerUserId: string,
		contactId: string,
		userId: string
	): Promise<ContactLink> {
		if (ownerUserId === userId) throw new OwnAccountLinkError();

		return await this.contactsRepository.manager.transaction(
			async manager => {
				await this.lockAccount(manager, userId);
				const contact = await this.lockContact(
					manager,
					ownerUserId,
					contactId,
					"active"
				);
				if (contact.linkedUserId === userId)
					return { contactId, userId };
				if (contact.linkedUserId)
					throw new ContactAlreadyLinkedError(contactId);

				await this.assertAccountIsFree(manager, ownerUserId, userId);
				await manager.update(
					Contact,
					{ id: contactId },
					{ linkedUserId: userId }
				);

				return { contactId, userId };
			}
		);
	}

	async unlink(ownerUserId: string, contactId: string): Promise<void> {
		await this.contactsRepository.manager.transaction(async manager => {
			await this.lockContact(manager, ownerUserId, contactId, "all");
			await manager.update(
				Contact,
				{ id: contactId },
				{ linkedUserId: null }
			);
		});
	}

	private async lockAccount(
		manager: EntityManager,
		userId: string
	): Promise<void> {
		const account = await manager.findOne("User", {
			where: { id: userId },
			lock: { mode: "for_no_key_update" }
		});
		if (!account) throw new LinkedAccountNotFoundError(userId);
	}

	private async lockContact(
		manager: EntityManager,
		ownerUserId: string,
		id: string,
		scope: ContactScope
	): Promise<Contact> {
		const contact = await manager.findOne(Contact, {
			where: { id, ownerUserId },
			withDeleted: scope === "all",
			lock: { mode: "pessimistic_write" }
		});
		if (!contact) throw new ContactNotFoundError(id);

		return contact;
	}

	private async assertAccountIsFree(
		manager: EntityManager,
		ownerUserId: string,
		userId: string
	): Promise<void> {
		const isLinked = await manager.exists(Contact, {
			where: { ownerUserId, linkedUserId: userId },
			withDeleted: true
		});
		if (isLinked) throw new AccountAlreadyLinkedError(userId);
	}
}
