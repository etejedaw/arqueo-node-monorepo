import {
	type SummaryHistoryEmail,
	type SummaryHistoryPayment
} from "../../core/models";

interface HistoryEntryBase {
	id: string;
	moment: string;
	versionNumber: number | null;
	isVersionPaid: boolean;
}

export interface EmailEntry extends HistoryEntryBase {
	kind: "email";
	email: SummaryHistoryEmail;
}

export interface PaymentEntry extends HistoryEntryBase {
	kind: "payment";
	payment: SummaryHistoryPayment;
}

export interface SavedVersionEntry extends HistoryEntryBase {
	kind: "version";
}

export type HistoryEntry = EmailEntry | PaymentEntry | SavedVersionEntry;
