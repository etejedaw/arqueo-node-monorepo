import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { AdjustmentsService } from "../adjustments/adjustments.service";
import { ContactsService } from "../contacts/contacts.service";
import { PeriodsService } from "../periods/periods.service";
import { SectionsService } from "../sections/sections.service";
import { TransactionsService } from "../transactions/transactions.service";
import { ContactWithoutEmailError } from "./contact-summaries.errors";
import { hasLines, summarizeContact } from "./helpers/summarize-contact.helper";
import type { ContactMonth } from "./interfaces/contact-month.interface";
import type { ContactSummary } from "./interfaces/contact-summary.interface";
import type { MonthContactSummary } from "./interfaces/month-contact-summary.interface";
import type { PeriodSummary } from "./interfaces/period-summary.interface";
import type { SendableSummary } from "./interfaces/sendable-summary.interface";
import type { SummaryContact } from "./interfaces/summary-contact.interface";
import type { SummaryPeriod } from "./interfaces/summary-period.interface";

@Injectable()
export class ContactSummariesService {
	constructor(
		private readonly dataSource: DataSource,
		private readonly periodsService: PeriodsService,
		private readonly contactsService: ContactsService,
		private readonly sectionsService: SectionsService,
		private readonly transactionsService: TransactionsService,
		private readonly adjustmentsService: AdjustmentsService
	) {}

	async findAll(
		userId: string,
		year: number,
		month: number
	): Promise<ContactSummary[]> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const contactMonth = await this.findMonth(
					manager,
					userId,
					year,
					month
				);
				const contacts = await this.contactsService.findAll(
					userId,
					"all",
					manager
				);

				return contacts
					.map(contact => summarizeContact(contact, contactMonth))
					.filter(summary => hasLines(summary));
			}
		);
	}

	async findOne(
		userId: string,
		year: number,
		month: number,
		contactId: string
	): Promise<MonthContactSummary> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const contactMonth = await this.findMonth(
					manager,
					userId,
					year,
					month
				);
				const contact = await this.contactsService.findOne(
					userId,
					contactId,
					manager
				);

				return {
					...summarizeContact(contact, contactMonth),
					closedAt: contactMonth.closedAt
				};
			}
		);
	}

	async findAllOfContact(
		contact: SummaryContact,
		periods: SummaryPeriod[]
	): Promise<PeriodSummary[]> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const summaries: PeriodSummary[] = [];
				for (const period of periods) {
					const contactMonth = await this.readPeriod(manager, period);
					summaries.push({
						year: period.year,
						month: period.month,
						...summarizeContact(contact, contactMonth)
					});
				}

				return summaries.filter(summary => hasLines(summary));
			}
		);
	}

	async findOneToSend(
		userId: string,
		year: number,
		month: number,
		contactId: string
	): Promise<SendableSummary> {
		const summary = await this.findOne(userId, year, month, contactId);
		const { email } = summary.contact;
		if (!email) throw new ContactWithoutEmailError();

		return { to: email, summary };
	}

	private async findMonth(
		manager: EntityManager,
		userId: string,
		year: number,
		month: number
	): Promise<ContactMonth> {
		const period = await this.periodsService.findOne(
			userId,
			year,
			month,
			manager
		);

		return await this.readPeriod(manager, period);
	}

	private async readPeriod(
		manager: EntityManager,
		{ id, closedAt }: SummaryPeriod
	): Promise<ContactMonth> {
		return {
			closedAt,
			sections: await this.sectionsService.findAllByPeriod(id, manager),
			rows: await this.transactionsService.findAllByPeriod(id, manager),
			adjustments: await this.adjustmentsService.findAllByPeriod(
				id,
				manager
			)
		};
	}
}
