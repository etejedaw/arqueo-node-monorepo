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

	async record(userId: string, email: SentEmail): Promise<void> {
		await this.emailsRepository.manager.transaction(async manager => {
			await manager.findOne("User", {
				where: { id: userId },
				withDeleted: true,
				lock: { mode: "for_key_share" }
			});
			await manager.insert(LoggedEmail, email);
		});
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
}
