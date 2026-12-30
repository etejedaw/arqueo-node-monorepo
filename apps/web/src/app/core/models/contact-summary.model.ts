import { type Adjustment } from "./adjustment.model";
import { type SectionType } from "./section.model";
import { type Installment } from "./transaction.model";

export interface ContactSummaryContact {
	id: string;
	name: string;
	email: string | null;
	deletedAt: string | null;
}

export interface ContactSummaryItem {
	id: string;
	description: string;
	date: string;
	amount: number;
}

export interface ContactSummaryLine {
	transactionId: string;
	sectionId: string;
	sectionName: string;
	sectionType: SectionType;
	description: string;
	date: string | null;
	amount: number;
	installment: Installment | null;
	items: ContactSummaryItem[];
}

export type ContactSummaryAdjustment = Pick<
	Adjustment,
	"id" | "description" | "amount" | "sortOrder"
>;

export interface ContactSummaryGroup<Line> {
	lines: Line[];
	subtotal: number;
}

export interface LastSummaryEmail {
	sentAt: string;
	to: string;
	cc: string[];
	hasChanged: boolean;
}

export interface ContactSummary {
	contact: ContactSummaryContact;
	shared: ContactSummaryGroup<ContactSummaryLine>;
	owed: ContactSummaryGroup<ContactSummaryLine>;
	adjustments: ContactSummaryGroup<ContactSummaryAdjustment>;
	total: number;
	closedAt: string | null;
	lastEmail: LastSummaryEmail | null;
}

export interface ContactSummaryTotal {
	contact: ContactSummaryContact;
	total: number;
}
