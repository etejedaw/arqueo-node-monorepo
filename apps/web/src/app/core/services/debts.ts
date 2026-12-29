import { HttpClient } from "@angular/common/http";
import { computed, inject, Injectable, signal } from "@angular/core";
import { tap } from "rxjs";

import { environment } from "../../../environments/environment";
import {
	type Creditor,
	type CreditorMonths,
	type Debt,
	type MonthRef
} from "../models";

@Injectable({ providedIn: "root" })
export class DebtsService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/debts`;
	private readonly knownCreditors = signal<readonly Creditor[]>([]);

	readonly hasCreditors = computed(() => this.knownCreditors().length > 0);
	readonly hasManyCreditors = computed(
		() => this.knownCreditors().length > 1
	);

	loadCreditors() {
		return this.http
			.get<Creditor[]>(this.baseUrl)
			.pipe(tap(creditors => this.knownCreditors.set(creditors)));
	}

	forgetCreditors() {
		this.knownCreditors.set([]);
	}

	getMonths(creditorId: string) {
		return this.http.get<CreditorMonths>(`${this.baseUrl}/${creditorId}`);
	}

	get(creditorId: string, { year, month }: MonthRef) {
		return this.http.get<Debt>(
			`${this.baseUrl}/${creditorId}/${year}/${month}`
		);
	}
}
