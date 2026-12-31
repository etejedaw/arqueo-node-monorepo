import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";

import { SummaryVersion } from "./entities/summary-version.entity";
import { contentOfSummary } from "./helpers/content-of-summary.helper";
import type { ContactMonth } from "./interfaces/contact-month.interface";
import type { VersionedSummary } from "./interfaces/versioned-summary.interface";
import { MAX_VERSION_NUMBER } from "./summary-versions.constants";
import { SummaryVersionNotFoundError } from "./summary-versions.errors";
import type { SummaryVersionHeader } from "./types/summary-version-header.type";

@Injectable()
export class SummaryVersionsService {
	constructor(
		@InjectRepository(SummaryVersion)
		private readonly versionsRepository: Repository<SummaryVersion>
	) {}

	async save(
		manager: EntityManager,
		{ periodId, contactId }: ContactMonth,
		summary: VersionedSummary
	): Promise<SummaryVersionHeader> {
		const { fingerprint, total } = summary;
		const saved = await this.findByFingerprint(
			manager,
			{ periodId, contactId },
			fingerprint
		);
		if (saved) return saved;

		const lastNumber = await manager.maximum(SummaryVersion, "number", {
			periodId,
			contactId
		});

		return await manager.save(
			manager.create(SummaryVersion, {
				periodId,
				contactId,
				number: (lastNumber ?? 0) + 1,
				fingerprint,
				total,
				content: contentOfSummary(summary)
			})
		);
	}

	async findAll(
		manager: EntityManager,
		{ periodId, contactId }: ContactMonth
	): Promise<SummaryVersionHeader[]> {
		return await manager.find(SummaryVersion, {
			select: {
				id: true,
				number: true,
				fingerprint: true,
				total: true,
				createdAt: true
			},
			where: { periodId, contactId },
			order: { number: "DESC" }
		});
	}

	async findById(
		manager: EntityManager,
		id: string
	): Promise<SummaryVersionHeader | null> {
		return await manager.findOne(SummaryVersion, { where: { id } });
	}

	async findByFingerprint(
		manager: EntityManager,
		{ periodId, contactId }: ContactMonth,
		fingerprint: string
	): Promise<SummaryVersionHeader | null> {
		return await manager.findOne(SummaryVersion, {
			where: { periodId, contactId, fingerprint }
		});
	}

	async findByNumber(
		{ periodId, contactId }: ContactMonth,
		number: number
	): Promise<SummaryVersion> {
		const version =
			Math.abs(number) <= MAX_VERSION_NUMBER
				? await this.versionsRepository.findOne({
						where: { periodId, contactId, number }
					})
				: null;
		if (!version) throw new SummaryVersionNotFoundError(number);

		return version;
	}
}
