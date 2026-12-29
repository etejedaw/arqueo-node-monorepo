import { Injectable } from "@nestjs/common";

import { ContactSharingService } from "../contacts/contact-sharing.service";
import { PeriodsService } from "../periods/periods.service";
import { DebtNotFoundError } from "./contact-summaries.errors";
import { ContactSummariesService } from "./contact-summaries.service";
import { currentMonth, isAfterMonth } from "./helpers/current-month.helper";
import type { ContactOfDebtor } from "./interfaces/contact-of-debtor.interface";
import type { Creditor } from "./interfaces/creditor.interface";
import type { CreditorMonths } from "./interfaces/creditor-months.interface";
import type { Debt } from "./interfaces/debt.interface";
import type { SummaryPeriod } from "./interfaces/summary-period.interface";

@Injectable()
export class DebtsService {
	constructor(
		private readonly contactSharingService: ContactSharingService,
		private readonly periodsService: PeriodsService,
		private readonly contactSummariesService: ContactSummariesService
	) {}

	async findCreditors(userId: string): Promise<Creditor[]> {
		const contacts =
			await this.contactSharingService.findAllSharedWith(userId);

		return contacts.map(creditorOf);
	}

	async findMonths(
		userId: string,
		creditorId: string
	): Promise<CreditorMonths> {
		const contact = await this.findContact(userId, creditorId);
		const summaries = await this.contactSummariesService.findAllOfContact(
			contact,
			await this.findVisiblePeriods(contact)
		);

		return {
			...creditorOf(contact),
			months: summaries.map(({ year, month, total }) => ({
				year,
				month,
				total
			}))
		};
	}

	async findOne(
		userId: string,
		creditorId: string,
		year: number,
		month: number
	): Promise<Debt> {
		const contact = await this.findContact(userId, creditorId);
		const periods = await this.findVisiblePeriods(contact);
		const summaries = await this.contactSummariesService.findAllOfContact(
			contact,
			periods.filter(
				period => period.year === year && period.month === month
			)
		);
		const summary = summaries.at(0);
		if (!summary) throw new DebtNotFoundError();

		return { ...summary, creditor: creditorOf(contact) };
	}

	private async findContact(
		userId: string,
		creditorId: string
	): Promise<ContactOfDebtor> {
		const contacts =
			await this.contactSharingService.findAllSharedWith(userId);
		const contact = contacts.find(({ id }) => id === creditorId);
		if (!contact) throw new DebtNotFoundError();

		return contact;
	}

	private async findVisiblePeriods({
		ownerUserId
	}: ContactOfDebtor): Promise<SummaryPeriod[]> {
		const lastVisible = currentMonth(new Date());
		const periods = await this.periodsService.findAll(ownerUserId);

		return periods.filter(period => !isAfterMonth(period, lastVisible));
	}
}

function creditorOf({ id, ownerUser }: ContactOfDebtor): Creditor {
	return { id, name: ownerUser.name };
}
