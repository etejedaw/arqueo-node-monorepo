import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { map } from "rxjs";

import { environment } from "../../../environments/environment";
import {
	type CreatedUser,
	type CreateUserBody,
	type GeneratedPassword,
	type UpdateUserBody,
	type UserAccount
} from "../models";

@Injectable({ providedIn: "root" })
export class UsersService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/admin/users`;

	list() {
		return this.http.get<UserAccount[]>(this.baseUrl);
	}

	create(body: CreateUserBody) {
		return this.http.post<CreatedUser>(this.baseUrl, body);
	}

	update(id: string, body: UpdateUserBody) {
		return this.http.patch<UserAccount>(`${this.baseUrl}/${id}`, body);
	}

	resetPassword(id: string) {
		return this.http.post<GeneratedPassword>(
			`${this.baseUrl}/${id}/reset-password`,
			null
		);
	}

	deactivate(id: string) {
		return this.http
			.patch<null>(`${this.baseUrl}/${id}/deactivate`, null)
			.pipe(map((): void => undefined));
	}

	reactivate(id: string) {
		return this.http
			.patch<null>(`${this.baseUrl}/${id}/reactivate`, null)
			.pipe(map((): void => undefined));
	}

	remove(id: string) {
		return this.http
			.delete<null>(`${this.baseUrl}/${id}`)
			.pipe(map((): void => undefined));
	}
}
