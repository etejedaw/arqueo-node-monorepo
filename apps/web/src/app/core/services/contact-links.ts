import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map } from "rxjs";

import { environment } from "../../../environments/environment";
import { type ContactLink } from "../models";

@Injectable({ providedIn: "root" })
export class ContactLinksService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/contact-links`;

	list() {
		return this.http.get<ContactLink[]>(this.baseUrl);
	}

	link({ contactId, userId }: ContactLink) {
		return this.http.put<ContactLink>(`${this.baseUrl}/${contactId}`, {
			userId
		});
	}

	unlink(contactId: string) {
		return this.http
			.delete<null>(`${this.baseUrl}/${contactId}`)
			.pipe(map((): void => undefined));
	}
}
