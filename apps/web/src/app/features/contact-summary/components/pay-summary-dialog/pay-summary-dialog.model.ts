import {
	type ContactSummaryContact,
	type MonthRef,
	type SummaryPayment
} from "../../../../core/models";
import { type PaymentChoice } from "../../payment-choices.model";

export interface PaySummaryData {
	month: MonthRef;
	contact: ContactSummaryContact;
	payment: SummaryPayment;
	choices: PaymentChoice[];
}

export interface PaySummaryResult {
	isOutdated: boolean;
}
