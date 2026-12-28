import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map } from "rxjs";

import { environment } from "../../../environments/environment";
import { type SessionScope, type UserSession } from "../../core/models";

@Injectable({ providedIn: "root" })
export class SessionsService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/users/me/sessions`;

	list() {
		return this.http.get<UserSession[]>(this.baseUrl);
	}

	close(id: string) {
		return this.http
			.delete<null>(`${this.baseUrl}/${id}`)
			.pipe(map((): void => undefined));
	}

	closeMany(scope: SessionScope) {
		return this.http
			.delete<null>(this.baseUrl, { params: { scope } })
			.pipe(map((): void => undefined));
	}
}
