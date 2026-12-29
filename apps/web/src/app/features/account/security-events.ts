import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";

import { environment } from "../../../environments/environment";
import {
	type ActivityEvent,
	type AuditedEvent,
	type SecurityEventAccount,
	type SecurityEventFilters,
	type SecurityEventPage
} from "../../core/models";

@Injectable({ providedIn: "root" })
export class SecurityEventsService {
	private readonly http = inject(HttpClient);

	listOwn(filters: SecurityEventFilters, cursor?: string) {
		return this.http.get<SecurityEventPage<ActivityEvent>>(
			`${environment.apiUrl}/users/me/security-events`,
			{ params: definedParams({ ...filters, cursor }) }
		);
	}

	listAll(filters: SecurityEventFilters, userId: string, cursor?: string) {
		return this.http.get<SecurityEventPage<AuditedEvent>>(
			`${environment.apiUrl}/admin/security-events`,
			{ params: definedParams({ ...filters, userId, cursor }) }
		);
	}

	listAccounts() {
		return this.http.get<SecurityEventAccount[]>(
			`${environment.apiUrl}/admin/users`
		);
	}
}

function definedParams(
	params: Record<string, string | undefined>
): Record<string, string> {
	return Object.fromEntries(
		Object.entries(params).filter(
			(entry): entry is [string, string] => !!entry[1]
		)
	);
}
