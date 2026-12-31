import { Injectable, Logger } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { ContactsService } from "../contacts/contacts.service";
import { EmailLogService } from "../email-log/email-log.service";
import { PeriodsService } from "../periods/periods.service";
import { SummaryPaymentsService } from "../summary-versions/summary-payments.service";
import { SummaryVersionsService } from "../summary-versions/summary-versions.service";
import { SummaryChangedError } from "./contact-summaries.errors";
import { ContactSummariesService } from "./contact-summaries.service";
import { fingerprintSummary } from "./helpers/fingerprint-summary.helper";
import type { ContactInPeriod } from "./interfaces/contact-in-period.interface";
import type { MonthContactSummary } from "./interfaces/month-contact-summary.interface";
import type { RegisteredPayment } from "./interfaces/registered-payment.interface";
import type { SavedSummary } from "./interfaces/saved-summary.interface";
import type { SendableSummary } from "./interfaces/sendable-summary.interface";
import type { SummaryHistory } from "./interfaces/summary-history.interface";
import type { SummaryMonth } from "./interfaces/summary-month.interface";
import type { SummaryTarget } from "./interfaces/summary-target.interface";
import type { SummaryVersionRef } from "./interfaces/summary-version-ref.interface";

@Injectable()
export class SummaryHistoryService {
	private readonly logger = new Logger(SummaryHistoryService.name);

	constructor(
		private readonly dataSource: DataSource,
		private readonly periodsService: PeriodsService,
		private readonly contactsService: ContactsService,
		private readonly emailLogService: EmailLogService,
		private readonly summaryVersionsService: SummaryVersionsService,
		private readonly summaryPaymentsService: SummaryPaymentsService,
		private readonly contactSummariesService: ContactSummariesService
	) {}

	async findHistory(
		userId: string,
		target: SummaryTarget
	): Promise<SummaryHistory> {
		return await this.dataSource.transaction(
			"REPEATABLE READ",
			async manager => {
				const contactInPeriod = await this.findContactInPeriod(
					manager,
					userId,
					target
				);
				const versions = await this.summaryVersionsService.findAll(
					manager,
					contactInPeriod
				);
				const emails = await this.emailLogService.findAll(
					contactInPeriod.periodId,
					contactInPeriod.contactId,
					manager
				);
				const payments = await this.summaryPaymentsService.findAll(
					manager,
					contactInPeriod
				);
				const numbers = new Map(
					versions.map(({ id, number }) => [id, number])
				);

				return {
					versions: versions.map(
						({ number, total, fingerprint, createdAt }) => ({
							number,
							total,
							revision: fingerprint,
							createdAt
						})
					),
					emails: emails.map(email => ({
						id: email.id,
						sentAt: email.createdAt,
						to: email.recipient,
						cc: email.copies,
						versionNumber:
							numbers.get(email.versionId ?? "") ?? null
					})),
					payments: payments.map((payment, index) => ({
						id: payment.id,
						paidAt: payment.createdAt,
						amount: payment.amount,
						versionNumber: payment.version.number,
						isLatest: index === 0
					}))
				};
			}
		);
	}

	async findVersion(
		userId: string,
		target: SummaryTarget,
		number: number
	): Promise<SavedSummary> {
		const { total, createdAt, content } =
			await this.summaryVersionsService.findByNumber(
				await this.findContactInPeriod(
					this.dataSource.manager,
					userId,
					target
				),
				number
			);

		return { ...content, number, total, createdAt };
	}

	async saveVersion(
		userId: string,
		target: SummaryTarget,
		revision: string
	): Promise<SummaryVersionRef> {
		const summary = await this.findCurrent(userId, target);

		return await this.write(
			userId,
			target,
			async (manager, contactInPeriod) => {
				const { number, total } = await this.saveCurrent(
					manager,
					contactInPeriod,
					summary,
					revision
				);

				return { number, total, revision };
			}
		);
	}

	async pay(
		userId: string,
		target: SummaryTarget,
		revision: string
	): Promise<RegisteredPayment> {
		const summary = await this.findCurrent(userId, target);

		return await this.write(
			userId,
			target,
			async (manager, contactInPeriod) => {
				const version =
					(await this.summaryVersionsService.findByFingerprint(
						manager,
						contactInPeriod,
						revision
					)) ??
					(await this.saveCurrent(
						manager,
						contactInPeriod,
						summary,
						revision
					));
				const payment = await this.summaryPaymentsService.pay(
					manager,
					contactInPeriod,
					version
				);

				return {
					id: payment.id,
					paidAt: payment.createdAt,
					amount: payment.amount,
					versionNumber: version.number
				};
			}
		);
	}

	async undoPayment(
		userId: string,
		target: SummaryTarget,
		paymentId: string
	): Promise<void> {
		await this.write(userId, target, async (manager, contactInPeriod) => {
			await this.summaryPaymentsService.undo(
				manager,
				contactInPeriod,
				paymentId
			);
		});
	}

	async recordEmail(
		userId: string,
		{ year, month }: SummaryMonth,
		{ to, summary }: SendableSummary,
		copies: string[]
	): Promise<void> {
		const contactId = summary.contact.id;
		const fingerprint = fingerprintSummary(summary);

		try {
			await this.write(
				userId,
				{ year, month, contactId },
				async (manager, contactInPeriod) => {
					const version = await this.saveCurrent(
						manager,
						contactInPeriod,
						summary,
						fingerprint
					);
					await this.emailLogService.record(manager, {
						...contactInPeriod,
						versionId: version.id,
						recipient: to,
						copies,
						fingerprint
					});
				}
			);
		} catch (error) {
			this.logger.error(
				`Summary of contact ${contactId} in period ${summary.periodId} was sent but could not be recorded`,
				error
			);
		}
	}

	private async findCurrent(
		userId: string,
		{ year, month, contactId }: SummaryTarget
	): Promise<MonthContactSummary> {
		return await this.contactSummariesService.findOne(
			userId,
			year,
			month,
			contactId
		);
	}

	private async findContactInPeriod(
		manager: EntityManager,
		userId: string,
		{ year, month, contactId }: SummaryTarget
	): Promise<ContactInPeriod> {
		const period = await this.periodsService.findOne(
			userId,
			year,
			month,
			manager
		);
		await this.contactsService.findOne(userId, contactId, manager);

		return { periodId: period.id, contactId };
	}

	private async write<Result>(
		userId: string,
		{ year, month, contactId }: SummaryTarget,
		work: (
			manager: EntityManager,
			contactInPeriod: ContactInPeriod
		) => Promise<Result>
	): Promise<Result> {
		return await this.dataSource.transaction(async manager => {
			await this.contactsService.lockForHistory(
				manager,
				userId,
				contactId
			);
			const period = await this.periodsService.findOneForShare(
				userId,
				year,
				month,
				manager
			);

			return await work(manager, { periodId: period.id, contactId });
		});
	}

	private async saveCurrent(
		manager: EntityManager,
		contactInPeriod: ContactInPeriod,
		summary: MonthContactSummary,
		revision: string
	) {
		const fingerprint = fingerprintSummary(summary);
		if (
			fingerprint !== revision ||
			summary.periodId !== contactInPeriod.periodId
		)
			throw new SummaryChangedError();

		return await this.summaryVersionsService.save(
			manager,
			contactInPeriod,
			{
				contactName: summary.contact.name,
				shared: summary.shared,
				owed: summary.owed,
				adjustments: summary.adjustments,
				total: summary.total,
				fingerprint
			}
		);
	}
}
