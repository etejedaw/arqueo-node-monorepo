import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map } from "rxjs";

import { environment } from "../../../environments/environment";
import {
	type CreateSectionBody,
	type DeleteSectionOptions,
	type MonthRef,
	type Section,
	type SectionCode,
	type UpdateSectionBody
} from "../../core/models";
import { monthApiUrl } from "../../shared/utils/month-api-url";

@Injectable({ providedIn: "root" })
export class SectionsService {
	private readonly http = inject(HttpClient);

	list(month: MonthRef) {
		return this.http.get<Section[]>(`${monthApiUrl(month)}/sections`);
	}

	create(month: MonthRef, body: CreateSectionBody) {
		return this.http.post<Section>(`${monthApiUrl(month)}/sections`, body);
	}

	update(month: MonthRef, id: string, body: UpdateSectionBody) {
		return this.http.patch<Section>(
			`${monthApiUrl(month)}/sections/${id}`,
			body
		);
	}

	reorder(month: MonthRef, sectionIds: readonly string[]) {
		return this.http.put<Section[]>(
			`${monthApiUrl(month)}/sections/order`,
			{ sectionIds }
		);
	}

	remove(
		month: MonthRef,
		id: string,
		{ withTransactions = false }: DeleteSectionOptions = {}
	) {
		return this.http
			.delete<null>(`${monthApiUrl(month)}/sections/${id}`, {
				params: withTransactions ? { withTransactions } : {}
			})
			.pipe(map((): void => undefined));
	}

	codes() {
		return this.http.get<SectionCode[]>(
			`${environment.apiUrl}/sections/codes`
		);
	}
}
