import { Injectable } from "@nestjs/common";

import { ContactLinksService } from "../contacts/contact-links.service";
import { PeriodsService } from "../periods/periods.service";
import { DebtNotFoundError } from "./contact-summaries.errors";
import { ContactSummariesService } from "./contact-summaries.service";
import { currentMonth, isAfterMonth } from "./helpers/current-month.helper";
import type { Creditor } from "./interfaces/creditor.interface";
import type { CreditorMonths } from "./interfaces/creditor-months.interface";
import type { Debt } from "./interfaces/debt.interface";
import type { LinkOfDebtor } from "./interfaces/link-of-debtor.interface";
import type { SummaryPeriod } from "./interfaces/summary-period.interface";

@Injectable()
export class DebtsService {
	constructor(
		private readonly contactLinksService: ContactLinksService,
		private readonly periodsService: PeriodsService,
		private readonly contactSummariesService: ContactSummariesService
	) {}

	async findCreditors(userId: string): Promise<Creditor[]> {
		const links = await this.contactLinksService.findAllLinkedTo(userId);

		return links.map(creditorOf);
	}

	async findMonths(
		userId: string,
		creditorId: string
	): Promise<CreditorMonths> {
		const link = await this.findLink(userId, creditorId);
		const summaries = await this.contactSummariesService.findAllOfContact(
			link,
			await this.findVisiblePeriods(link)
		);

		return {
			...creditorOf(link),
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
		const link = await this.findLink(userId, creditorId);
		const periods = await this.findVisiblePeriods(link);
		const summaries = await this.contactSummariesService.findAllOfContact(
			link,
			periods.filter(
				period => period.year === year && period.month === month
			)
		);
		const summary = summaries.at(0);
		if (!summary) throw new DebtNotFoundError();

		return { ...summary, creditor: creditorOf(link) };
	}

	private async findLink(
		userId: string,
		creditorId: string
	): Promise<LinkOfDebtor> {
		const links = await this.contactLinksService.findAllLinkedTo(userId);
		const link = links.find(({ id }) => id === creditorId);
		if (!link) throw new DebtNotFoundError();

		return link;
	}

	private async findVisiblePeriods({
		ownerUserId
	}: LinkOfDebtor): Promise<SummaryPeriod[]> {
		const lastVisible = currentMonth(new Date());
		const periods = await this.periodsService.findAll(ownerUserId);

		return periods.filter(period => !isAfterMonth(period, lastVisible));
	}
}

function creditorOf({ id, ownerUser }: LinkOfDebtor): Creditor {
	return { id, name: ownerUser.name };
}
