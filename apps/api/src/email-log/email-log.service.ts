import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { LoggedEmail } from "./entities/logged-email.entity";
import type { SentEmail } from "./interfaces/sent-email.interface";

@Injectable()
export class EmailLogService {
	constructor(
		@InjectRepository(LoggedEmail)
		private readonly emailsRepository: Repository<LoggedEmail>
	) {}

	async record(manager: EntityManager, email: SentEmail): Promise<void> {
		await manager.insert(LoggedEmail, email);
	}

	async findLatest(
		periodId: string,
		contactId: string,
		manager: EntityManager = this.emailsRepository.manager
	): Promise<LoggedEmail | null> {
		return await manager.findOne(LoggedEmail, {
			where: { periodId, contactId },
			order: { createdAt: "DESC", id: "DESC" }
		});
	}

	async findAll(
		periodId: string,
		contactId: string,
		manager: EntityManager = this.emailsRepository.manager
	): Promise<LoggedEmail[]> {
		return await manager.find(LoggedEmail, {
			where: { periodId, contactId },
			order: { createdAt: "DESC", id: "DESC" }
		});
	}
}
