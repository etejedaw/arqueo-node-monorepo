import {
	type MonthRef,
	type SummaryHistoryPayment
} from "../../../../core/models";

export interface UndoPaymentData {
	month: MonthRef;
	contactId: string;
	payment: SummaryHistoryPayment;
}

export interface UndoPaymentResult {
	isOutdated: boolean;
}
