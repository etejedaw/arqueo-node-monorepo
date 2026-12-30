import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { computed, inject, Injectable, signal } from "@angular/core";
import { Router } from "@angular/router";
import {
	catchError,
	firstValueFrom,
	from,
	map,
	type Observable,
	of,
	switchMap,
	tap,
	throwError
} from "rxjs";

import { environment } from "../../../environments/environment";
import {
	type AccessTokenResponse,
	type AccountChanges,
	type AdministeredUser,
	type LoginCredentials,
	type User
} from "../models";
import { AmountsService } from "./amounts";

export const REFRESH_LOCK_NAME = "arqueo-refresh";

const REFRESH_TOKEN_ALREADY_ROTATED_STATUS = 409;

function isRotatedByAnotherTab(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse &&
		error.status === REFRESH_TOKEN_ALREADY_ROTATED_STATUS
	);
}

@Injectable({ providedIn: "root" })
export class AuthService {
	private readonly http = inject(HttpClient);
	private readonly router = inject(Router);
	private readonly amounts = inject(AmountsService);

	private readonly accessToken = signal<string | null>(null);
	private readonly currentUser = signal<User | null>(null);
	private closedSessions = 0;

	readonly user = this.currentUser.asReadonly();
	readonly isLoggedIn = computed(() => this.accessToken() !== null);
	readonly isAdmin = computed(() => this.currentUser()?.role === "admin");

	token(): string | null {
		return this.accessToken();
	}

	login(credentials: LoginCredentials): Observable<string> {
		return this.postForAccessToken("/auth/login", credentials).pipe(
			tap(token => this.accessToken.set(token))
		);
	}

	refresh(): Observable<string> {
		return this.refreshOneTabAtATime().pipe(
			tap(this.ifSessionStaysOpen(token => this.accessToken.set(token)))
		);
	}

	loadUser(): Observable<User> {
		return this.http
			.get<User>(`${environment.apiUrl}/users/me`)
			.pipe(tap(user => this.currentUser.set(user)));
	}

	updateName(name: string): Observable<User> {
		return this.http
			.patch<User>(`${environment.apiUrl}/users/me`, { name })
			.pipe(
				tap(this.ifSessionStaysOpen(user => this.currentUser.set(user)))
			);
	}

	updateOwnAccountAsAdmin(
		user: User,
		changes: AccountChanges
	): Observable<User> {
		return this.http
			.patch<AdministeredUser>(
				`${environment.apiUrl}/admin/users/${user.id}`,
				changes
			)
			.pipe(
				map(({ name, email }) => ({ ...user, name, email })),
				tap(
					this.ifSessionStaysOpen(updated =>
						this.currentUser.set(updated)
					)
				)
			);
	}

	changePassword(
		currentPassword: string,
		password: string
	): Observable<void> {
		return this.http
			.patch<null>(`${environment.apiUrl}/users/me/password`, {
				currentPassword,
				password
			})
			.pipe(map(() => undefined));
	}

	requestPasswordLink(email: string): Observable<void> {
		return this.http
			.post<null>(`${environment.apiUrl}/auth/forgot-password`, { email })
			.pipe(map(() => undefined));
	}

	recoverPassword(token: string, password: string): Observable<void> {
		return this.http
			.post<null>(
				`${environment.apiUrl}/auth/recover-password`,
				{ token, password },
				{ withCredentials: true }
			)
			.pipe(
				map(() => undefined),
				tap(() => this.forgetSession())
			);
	}

	restoreSession(): Observable<User | null> {
		return this.refresh().pipe(
			switchMap(() => this.loadUser()),
			catchError(() => of(null))
		);
	}

	logout(): Observable<void> {
		return this.http
			.post<void>(`${environment.apiUrl}/auth/logout`, null, {
				withCredentials: true
			})
			.pipe(
				catchError(() => of(undefined)),
				map(() => undefined),
				tap(() => this.clearSession())
			);
	}

	clearSession() {
		this.forgetSession();
		this.router.navigate(["/login"]);
	}

	private forgetSession() {
		this.closedSessions++;
		this.accessToken.set(null);
		this.currentUser.set(null);
		this.amounts.reset();
	}

	private ifSessionStaysOpen<T>(apply: (value: T) => void) {
		const closedBefore = this.closedSessions;
		return (value: T) => {
			if (this.closedSessions === closedBefore) {
				apply(value);
			}
		};
	}

	private refreshOneTabAtATime(): Observable<string> {
		const locks =
			typeof navigator === "undefined" ? undefined : navigator.locks;
		if (!locks) {
			return this.refreshRetryingRotatedToken();
		}
		return from(
			locks.request(REFRESH_LOCK_NAME, () =>
				firstValueFrom(this.refreshRetryingRotatedToken())
			)
		);
	}

	private refreshRetryingRotatedToken(): Observable<string> {
		return this.postRefresh().pipe(
			catchError(error =>
				isRotatedByAnotherTab(error)
					? this.postRefresh()
					: throwError(() => error)
			)
		);
	}

	private postRefresh(): Observable<string> {
		return this.postForAccessToken("/auth/refresh", null);
	}

	private postForAccessToken(
		path: string,
		body: LoginCredentials | null
	): Observable<string> {
		return this.http
			.post<AccessTokenResponse>(`${environment.apiUrl}${path}`, body, {
				withCredentials: true
			})
			.pipe(map(response => response.accessToken));
	}
}
