import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";

import {
	type ContactSummary,
	type ContactSummaryTotal,
	type MonthRef,
	type RecordedSummaryPayment,
	type SummaryHistory,
	type SummaryVersion,
	type SummaryVersionRef
} from "../../core/models";
import { monthApiUrl } from "../../shared/utils/month-api-url";

@Injectable({ providedIn: "root" })
export class ContactSummaryService {
	private readonly http = inject(HttpClient);

	list(month: MonthRef) {
		return this.http.get<ContactSummaryTotal[]>(
			`${monthApiUrl(month)}/contact-summaries`
		);
	}

	get(month: MonthRef, contactId: string) {
		return this.http.get<ContactSummary>(summaryUrl(month, contactId));
	}

	sendByEmail(month: MonthRef, contactId: string, cc: string[]) {
		return this.http.post<void>(`${summaryUrl(month, contactId)}/email`, {
			cc
		});
	}

	history(month: MonthRef, contactId: string) {
		return this.http.get<SummaryHistory>(
			`${summaryUrl(month, contactId)}/history`
		);
	}

	version(month: MonthRef, contactId: string, number: number) {
		return this.http.get<SummaryVersion>(
			`${summaryUrl(month, contactId)}/versions/${number}`
		);
	}

	saveVersion(month: MonthRef, contactId: string, revision: string) {
		return this.http.post<SummaryVersionRef>(
			`${summaryUrl(month, contactId)}/versions`,
			{ revision }
		);
	}

	markAsPaid(month: MonthRef, contactId: string, revision: string) {
		return this.http.post<RecordedSummaryPayment>(
			`${summaryUrl(month, contactId)}/payments`,
			{ revision }
		);
	}

	undoPayment(month: MonthRef, contactId: string, paymentId: string) {
		return this.http.delete<void>(
			`${summaryUrl(month, contactId)}/payments/${paymentId}`
		);
	}
}

function summaryUrl(month: MonthRef, contactId: string): string {
	return `${monthApiUrl(month)}/contacts/${contactId}/summary`;
}
