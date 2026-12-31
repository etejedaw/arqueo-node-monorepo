import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { AdjustmentsService } from "../adjustments/adjustments.service";
import { ContactsService } from "../contacts/contacts.service";
import { EmailLogService } from "../email-log/email-log.service";
import { PeriodsService } from "../periods/periods.service";
import { SectionsService } from "../sections/sections.service";
import { SummaryPaymentsService } from "../summary-versions/summary-payments.service";
import { SummaryVersionsService } from "../summary-versions/summary-versions.service";
import { TransactionsService } from "../transactions/transactions.service";
import { ContactWithoutEmailError } from "./contact-summaries.errors";
import { fingerprintSummary } from "./helpers/fingerprint-summary.helper";
import { hasLines, summarizeContact } from "./helpers/summarize-contact.helper";
import type { ContactMonth } from "./interfaces/contact-month.interface";
import type { ContactSummary } from "./interfaces/contact-summary.interface";
import type { ContactSummaryWithPayment } from "./interfaces/contact-summary-with-payment.interface";
import type { EmailedContactSummary } from "./interfaces/emailed-contact-summary.interface";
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
		private readonly adjustmentsService: AdjustmentsService,
		private readonly emailLogService: EmailLogService,
		private readonly summaryVersionsService: SummaryVersionsService,
		private readonly summaryPaymentsService: SummaryPaymentsService
	) {}

	async findAll(
		userId: string,
		year: number,
		month: number
	): Promise<ContactSummaryWithPayment[]> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const period = await this.periodsService.findOne(
					userId,
					year,
					month,
					manager
				);
				const contactMonth = await this.readPeriod(manager, period);
				const contacts = await this.contactsService.findAll(
					userId,
					"all",
					manager
				);

				const summaries = contacts
					.map(contact => summarizeContact(contact, contactMonth))
					.filter(summary => hasLines(summary));
				const payments = await this.summaryPaymentsService.findStates(
					manager,
					period.id,
					summaries.map(totalOf)
				);

				return summaries.map((summary, index) => ({
					...summary,
					payment: payments[index]
				}));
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

				const version = email?.versionId
					? await this.summaryVersionsService.findById(
							manager,
							email.versionId
						)
					: null;
				const [payment] = await this.summaryPaymentsService.findStates(
					manager,
					summary.periodId,
					[totalOf(summary)]
				);
				const revision = fingerprintSummary(summary);

				return {
					...summary,
					payment,
					revision,
					lastEmail: email && {
						sentAt: email.createdAt,
						to: email.recipient,
						cc: email.copies,
						hasChanged: email.fingerprint !== revision,
						version: version && {
							number: version.number,
							total: version.total,
							revision: version.fingerprint
						}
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

function totalOf({ contact, total }: ContactSummary) {
	return { contactId: contact.id, total };
}
