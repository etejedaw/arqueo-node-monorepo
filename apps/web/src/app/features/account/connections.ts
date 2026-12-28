import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map } from "rxjs";

import { environment } from "../../../environments/environment";
import { type ConnectedApp } from "../../core/models";

@Injectable({ providedIn: "root" })
export class ConnectionsService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/oauth/connections`;

	list() {
		return this.http.get<ConnectedApp[]>(this.baseUrl);
	}

	disconnect(id: string) {
		return this.http
			.delete<null>(`${this.baseUrl}/${id}`)
			.pipe(map((): void => undefined));
	}
}
