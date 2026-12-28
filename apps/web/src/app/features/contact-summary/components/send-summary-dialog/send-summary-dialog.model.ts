import {
	type ContactSummaryContact,
	type MonthRef
} from "../../../../core/models";

export interface SendSummaryData {
	month: MonthRef;
	contact: ContactSummaryContact;
}

export interface SendSummaryResult {
	contactChanged: boolean;
}
