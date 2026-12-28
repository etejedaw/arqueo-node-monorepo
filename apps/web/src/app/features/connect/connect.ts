import { HttpClient } from "@angular/common/http";
import { DOCUMENT, inject, Injectable } from "@angular/core";

import { environment } from "../../../environments/environment";
import {
	type ConnectionDecision,
	type ConnectionRequest
} from "../../core/models";

@Injectable({ providedIn: "root" })
export class ConnectService {
	private readonly http = inject(HttpClient);
	private readonly document = inject(DOCUMENT);

	find(uid: string) {
		return this.http.get<ConnectionRequest>(`${requestUrl(uid)}/details`);
	}

	approve(uid: string, allowWrite: boolean) {
		return this.http.post<ConnectionDecision>(
			`${requestUrl(uid)}/approve`,
			{ allowWrite }
		);
	}

	deny(uid: string) {
		return this.http.post<ConnectionDecision>(
			`${requestUrl(uid)}/deny`,
			null
		);
	}

	leaveTo(url: string) {
		this.document.defaultView?.location.assign(url);
	}
}

function requestUrl(uid: string): string {
	return `${environment.apiUrl}/oauth/interactions/${encodeURIComponent(uid)}`;
}
