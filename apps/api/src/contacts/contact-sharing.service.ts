import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import {
	ContactNotFoundError,
	SharedContactWithoutEmailError
} from "./contacts.errors";
import { Contact } from "./entities/contact.entity";
import type { SharedContact } from "./interfaces/shared-contact.interface";
import type { ContactScope } from "./types/contact-scope.type";

@Injectable()
export class ContactSharingService {
	constructor(
		@InjectRepository(Contact)
		private readonly contactsRepository: Repository<Contact>
	) {}

	async findAllSharedWith(userId: string): Promise<SharedContact[]> {
		const contacts = await this.contactsRepository
			.createQueryBuilder("contact")
			.withDeleted()
			.innerJoin("contact.ownerUser", "owner")
			.addSelect(["owner.id", "owner.name"])
			.innerJoin("User", "reader", "reader.email = contact.email")
			.where("reader.id = :userId", { userId })
			.andWhere("contact.sharedByEmail = true")
			.andWhere("owner.deletedAt IS NULL")
			.andWhere("owner.id <> reader.id")
			.orderBy("owner.name", "ASC")
			.addOrderBy("contact.id", "ASC")
			.getMany();

		return contacts as SharedContact[];
	}

	async share(ownerUserId: string, contactId: string): Promise<void> {
		await this.contactsRepository.manager.transaction(async manager => {
			const { email } = await this.lockContact(
				manager,
				ownerUserId,
				contactId,
				"active"
			);
			if (!email) throw new SharedContactWithoutEmailError(contactId);

			await manager.update(
				Contact,
				{ id: contactId },
				{ sharedByEmail: true }
			);
		});
	}

	async unshare(ownerUserId: string, contactId: string): Promise<void> {
		await this.contactsRepository.manager.transaction(async manager => {
			await this.lockContact(manager, ownerUserId, contactId, "all");
			await manager.update(
				Contact,
				{ id: contactId },
				{ sharedByEmail: false }
			);
		});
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
}
