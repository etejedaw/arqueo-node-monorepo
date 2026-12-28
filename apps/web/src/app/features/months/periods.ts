import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";

import { environment } from "../../../environments/environment";
import { type MonthRef, type Period } from "../../core/models";
import { monthApiUrl } from "../../shared/utils/month-api-url";

@Injectable({ providedIn: "root" })
export class PeriodsService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/periods`;

	list() {
		return this.http.get<Period[]>(this.baseUrl);
	}

	create({ year, month }: MonthRef) {
		return this.http.post<Period>(this.baseUrl, { year, month });
	}

	close(month: MonthRef) {
		return this.http.patch<Period>(`${monthApiUrl(month)}/close`, null);
	}

	reopen(month: MonthRef) {
		return this.http.patch<Period>(`${monthApiUrl(month)}/reopen`, null);
	}

	remove(month: MonthRef) {
		return this.http.delete<void>(monthApiUrl(month));
	}
}
