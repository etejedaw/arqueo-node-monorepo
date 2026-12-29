import {
	type ContactSummaryAdjustment,
	type ContactSummaryGroup,
	type ContactSummaryItem,
	type ContactSummaryLine
} from "./contact-summary.model";
import { type MonthRef } from "./period.model";

export interface Creditor {
	id: string;
	name: string;
}

export interface DebtMonth extends MonthRef {
	total: number;
}

export interface CreditorMonths extends Creditor {
	months: DebtMonth[];
}

export type DebtItem = Omit<ContactSummaryItem, "id">;

export interface DebtLine extends Pick<
	ContactSummaryLine,
	"sectionType" | "description" | "date" | "amount" | "installment"
> {
	items: DebtItem[];
}

export type DebtAdjustment = Pick<
	ContactSummaryAdjustment,
	"description" | "amount"
>;

export interface Debt extends DebtMonth {
	creditor: Creditor;
	shared: ContactSummaryGroup<DebtLine>;
	owed: ContactSummaryGroup<DebtLine>;
	adjustments: ContactSummaryGroup<DebtAdjustment>;
}
