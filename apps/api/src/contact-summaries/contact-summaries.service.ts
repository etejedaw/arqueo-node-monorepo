import { Injectable, Logger } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { AdjustmentsService } from "../adjustments/adjustments.service";
import { ContactsService } from "../contacts/contacts.service";
import { EmailLogService } from "../email-log/email-log.service";
import { PeriodsService } from "../periods/periods.service";
import { SectionsService } from "../sections/sections.service";
import { TransactionsService } from "../transactions/transactions.service";
import { ContactWithoutEmailError } from "./contact-summaries.errors";
import { fingerprintSummary } from "./helpers/fingerprint-summary.helper";
import { hasLines, summarizeContact } from "./helpers/summarize-contact.helper";
import type { ContactMonth } from "./interfaces/contact-month.interface";
import type { ContactSummary } from "./interfaces/contact-summary.interface";
import type { EmailedContactSummary } from "./interfaces/emailed-contact-summary.interface";
import type { MonthContactSummary } from "./interfaces/month-contact-summary.interface";
import type { PeriodSummary } from "./interfaces/period-summary.interface";
import type { SendableSummary } from "./interfaces/sendable-summary.interface";
import type { SummaryContact } from "./interfaces/summary-contact.interface";
import type { SummaryPeriod } from "./interfaces/summary-period.interface";

@Injectable()
export class ContactSummariesService {
	private readonly logger = new Logger(ContactSummariesService.name);

	constructor(
		private readonly dataSource: DataSource,
		private readonly periodsService: PeriodsService,
		private readonly contactsService: ContactsService,
		private readonly sectionsService: SectionsService,
		private readonly transactionsService: TransactionsService,
		private readonly adjustmentsService: AdjustmentsService,
		private readonly emailLogService: EmailLogService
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
			async manager =>
				await this.readOne(manager, userId, year, month, contactId)
		);
	}

	async findOneWithLastEmail(
		userId: string,
		year: number,
		month: number,
		contactId: string
	): Promise<EmailedContactSummary> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const summary = await this.readOne(
					manager,
					userId,
					year,
					month,
					contactId
				);
				const email = await this.emailLogService.findLatest(
					summary.periodId,
					contactId,
					manager
				);

				return {
					...summary,
					lastEmail: email && {
						sentAt: email.createdAt,
						to: email.recipient,
						cc: email.copies,
						hasChanged:
							email.fingerprint !== fingerprintSummary(summary)
					}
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

	async recordEmail(
		userId: string,
		{ to, summary }: SendableSummary,
		copies: string[]
	): Promise<void> {
		const { contact, periodId } = summary;

		try {
			await this.emailLogService.record(userId, {
				contactId: contact.id,
				periodId,
				recipient: to,
				copies,
				fingerprint: fingerprintSummary(summary)
			});
		} catch (error) {
			this.logger.error(
				`Summary of contact ${contact.id} in period ${periodId} was sent but could not be recorded`,
				error
			);
		}
	}

	private async readOne(
		manager: EntityManager,
		userId: string,
		year: number,
		month: number,
		contactId: string
	): Promise<MonthContactSummary> {
		const period = await this.periodsService.findOne(
			userId,
			year,
			month,
			manager
		);
		const contactMonth = await this.readPeriod(manager, period);
		const contact = await this.contactsService.findOne(
			userId,
			contactId,
			manager
		);

		return {
			...summarizeContact(contact, contactMonth),
			periodId: period.id,
			closedAt: contactMonth.closedAt
		};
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
