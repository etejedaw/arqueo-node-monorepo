import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";

import { ContactsService } from "../contacts/contacts.service";
import { MailService } from "../mail/mail.service";
import { SectionNoticesService } from "../section-notices/section-notices.service";
import { SectionsService } from "../sections/sections.service";
import { TransactionsService } from "../transactions/transactions.service";
import { UsersService } from "../users/users.service";
import { composeSectionEmail } from "./helpers/compose-section-email.helper";
import {
	findSectionChanges,
	summarizeSection
} from "./helpers/section-changes.helper";
import type { DueNotice } from "./interfaces/due-notice.interface";
import { renderSummaryEmail } from "./utils/render-summary-email";

@Injectable()
export class SectionNoticesMailerService {
	private readonly logger = new Logger(SectionNoticesMailerService.name);

	constructor(
		private readonly sectionNoticesService: SectionNoticesService,
		private readonly sectionsService: SectionsService,
		private readonly transactionsService: TransactionsService,
		private readonly contactsService: ContactsService,
		private readonly usersService: UsersService,
		private readonly mailService: MailService
	) {}

	@Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
	async sendDue(): Promise<void> {
		for (;;) {
			const notice = await this.sectionNoticesService.claimNextDue();
			if (!notice) return;

			try {
				await this.send(notice);
			} catch (error) {
				this.logger.error(
					`Notice of section ${notice.sectionId} could not be sent, attempt ${notice.attempts}`,
					error
				);
			}
		}
	}

	private async send(notice: DueNotice): Promise<void> {
		const { sectionId, contactId, periodId, userId, year, month } = notice;
		const section = await this.sectionsService.findOne(periodId, sectionId);
		const contact = await this.contactsService.findOne(userId, contactId);
		const rows = (
			await this.transactionsService.findAllByPeriod(periodId)
		).filter(row => row.sectionId === sectionId);
		const changes = findSectionChanges(
			contact,
			section,
			notice.rowsBefore,
			rows
		);
		const isWanted =
			this.mailService.isConfigured &&
			section.notifyContact &&
			section.defaultContactId === contactId &&
			!contact.deletedAt;

		if (isWanted && contact.email && changes.length > 0) {
			const owner = await this.usersService.findById(userId, "active");
			const { shared, owed, total } = summarizeSection(
				contact,
				section,
				rows
			);
			const email = composeSectionEmail({
				sectionName: section.name,
				month: { year, month },
				ownerName: owner.name,
				shared,
				owed,
				total,
				rowTotals: new Map(rows.map(({ id, amount }) => [id, amount])),
				changes,
				reachesFollowing: notice.reachesFollowing
			});
			await this.mailService.send(contact.email, {
				...renderSummaryEmail(email),
				replyTo: { name: owner.name, address: owner.email }
			});
		}

		await this.sectionNoticesService.settle(notice, rows);
	}
}
