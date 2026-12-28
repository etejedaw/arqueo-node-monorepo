import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, Not, Repository } from "typeorm";

import sectionNoticesConfig from "../common/config/section-notices.config";
import { SectionNotice } from "./entities/section-notice.entity";
import { haveSameAmounts, rowsOfSection } from "./helpers/section-rows.helper";
import type { ClaimedNotice } from "./interfaces/claimed-notice.interface";
import type { NoticeMonth } from "./interfaces/notice-month.interface";
import type { NoticeRow } from "./interfaces/notice-row.interface";
import type { NoticeSection } from "./interfaces/notice-section.interface";
import type { TrackedWork } from "./interfaces/tracked-work.interface";
import { MAX_NOTICE_ATTEMPTS } from "./section-notices.constants";

@Injectable()
export class SectionNoticesService {
	constructor(
		@InjectRepository(SectionNotice)
		private readonly noticesRepository: Repository<SectionNotice>,
		@Inject(sectionNoticesConfig.KEY)
		private readonly config: ConfigType<typeof sectionNoticesConfig>
	) {}

	async track<Result>(
		manager: EntityManager,
		{
			periodId,
			readRows,
			run,
			reachesFollowing = () => false
		}: TrackedWork<Result>
	): Promise<Result> {
		const sections = await manager.find<NoticeSection>("Section", {
			where: {
				periodId,
				notifyContact: true,
				defaultContactId: Not(IsNull())
			},
			order: { id: "ASC" }
		});
		if (sections.length === 0) return await run();

		const before = await readRows();
		const result = await run();
		const after = await readRows();

		for (const section of sections) {
			const rowsBefore = rowsOfSection(before, section.id);
			if (haveSameAmounts(rowsBefore, rowsOfSection(after, section.id)))
				continue;

			await this.schedule(
				manager,
				section,
				rowsBefore,
				reachesFollowing(result)
			);
		}

		return result;
	}

	async claimNextDue(): Promise<ClaimedNotice | null> {
		return await this.noticesRepository.manager.transaction(
			async manager => {
				const { entities, raw } = await manager
					.createQueryBuilder(SectionNotice, "notice")
					.innerJoin("notice.section", "section")
					.innerJoin(
						"Period",
						"period",
						"period.id = section.periodId"
					)
					.innerJoin("User", "owner", "owner.id = period.userId")
					.addSelect("period.id", "periodId")
					.addSelect("period.userId", "userId")
					.addSelect("period.year", "year")
					.addSelect("period.month", "month")
					.where("notice.sendAt <= :now", { now: new Date() })
					.andWhere("notice.attempts < :maxAttempts", {
						maxAttempts: MAX_NOTICE_ATTEMPTS
					})
					.andWhere("owner.deletedAt IS NULL")
					.orderBy("notice.sendAt", "ASC")
					.limit(1)
					.setLock("pessimistic_write", undefined, ["notice"])
					.setOnLocked("skip_locked")
					.getRawAndEntities<NoticeMonth>();
				const notice = entities.at(0);
				if (!notice) return null;

				notice.attempts++;
				notice.sendAt = new Date(
					Date.now() + this.config.delayMs * notice.attempts
				);
				await manager.save(notice);
				const { periodId, userId, year, month } = raw[0];

				return {
					id: notice.id,
					attempts: notice.attempts,
					sectionId: notice.sectionId,
					contactId: notice.contactId,
					rowsBefore: notice.rowsBefore,
					reachesFollowing: notice.reachesFollowing,
					periodId,
					userId,
					year,
					month
				};
			}
		);
	}

	async settle(
		{ id, attempts, sectionId, contactId }: ClaimedNotice,
		reportedRows: NoticeRow[]
	): Promise<void> {
		await this.noticesRepository.manager.transaction(async manager => {
			const notice = await manager.findOne(SectionNotice, {
				where: { id },
				lock: { mode: "pessimistic_write" }
			});
			if (!notice) return;

			if (notice.attempts === attempts) {
				await manager.remove(notice);
				return;
			}
			if (notice.contactId !== contactId) return;

			notice.rowsBefore = rowsOfSection(reportedRows, sectionId);
			await manager.save(notice);
		});
	}

	private async schedule(
		manager: EntityManager,
		{ id, defaultContactId }: NoticeSection,
		rowsBefore: NoticeRow[],
		reachesFollowing: boolean
	): Promise<void> {
		await manager.query(
			`
				INSERT INTO section_notices AS notice
					(section_id, contact_id, rows_before, reaches_following, send_at)
				VALUES ($1, $2, $3, $4, $5)
				ON CONFLICT (section_id) DO UPDATE SET
					rows_before = CASE
						WHEN notice.contact_id = excluded.contact_id THEN notice.rows_before
						ELSE excluded.rows_before
					END,
					reaches_following = excluded.reaches_following
						OR (notice.reaches_following AND notice.contact_id = excluded.contact_id),
					contact_id = excluded.contact_id,
					attempts = 0,
					send_at = excluded.send_at,
					updated_at = now()
			`,
			[
				id,
				defaultContactId,
				JSON.stringify(rowsBefore),
				reachesFollowing,
				new Date(Date.now() + this.config.delayMs)
			]
		);
	}
}
