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

export type SummaryPaymentStatus = "unpaid" | "paid" | "underpaid" | "overpaid";

export interface SummaryPayment {
	status: SummaryPaymentStatus;
	paid: number;
	pending: number;
}

export interface SummaryVersionRef {
	number: number;
	total: number;
	revision: string;
}

export interface LastSummaryEmail {
	sentAt: string;
	to: string;
	cc: string[];
	hasChanged: boolean;
	version: SummaryVersionRef | null;
}

export interface ContactSummary {
	contact: ContactSummaryContact;
	shared: ContactSummaryGroup<ContactSummaryLine>;
	owed: ContactSummaryGroup<ContactSummaryLine>;
	adjustments: ContactSummaryGroup<ContactSummaryAdjustment>;
	total: number;
	closedAt: string | null;
	lastEmail: LastSummaryEmail | null;
	payment: SummaryPayment;
	revision: string;
}

export interface ContactSummaryTotal {
	contact: ContactSummaryContact;
	total: number;
	payment: SummaryPayment;
}

export interface SummaryHistoryVersion extends SummaryVersionRef {
	createdAt: string;
}

export interface SummaryHistoryEmail {
	id: string;
	sentAt: string;
	to: string;
	cc: string[];
	versionNumber: number | null;
}

export interface RecordedSummaryPayment {
	id: string;
	paidAt: string;
	amount: number;
	versionNumber: number;
}

export interface SummaryHistoryPayment extends RecordedSummaryPayment {
	isLatest: boolean;
}

export interface SummaryHistory {
	versions: SummaryHistoryVersion[];
	emails: SummaryHistoryEmail[];
	payments: SummaryHistoryPayment[];
}

export type SummaryVersionLine = Omit<
	ContactSummaryLine,
	"sectionId" | "sectionName"
>;

export type SummaryVersionAdjustment = Omit<
	ContactSummaryAdjustment,
	"sortOrder"
>;

export interface SummaryVersion {
	number: number;
	total: number;
	createdAt: string;
	contactName: string;
	shared: ContactSummaryGroup<SummaryVersionLine>;
	owed: ContactSummaryGroup<SummaryVersionLine>;
	adjustments: ContactSummaryGroup<SummaryVersionAdjustment>;
}
