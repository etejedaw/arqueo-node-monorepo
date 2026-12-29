import { computed, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import {
	type ActivatedRouteSnapshot,
	type CanActivateFn,
	provideRouter,
	Router,
	type RouterStateSnapshot,
	UrlTree
} from "@angular/router";
import { firstValueFrom, type Observable, of, throwError } from "rxjs";

import { type User } from "../models";
import { AuthService } from "../services/auth";
import { adminGuard } from "./admin-guard";
import { authGuard } from "./auth-guard";
import { guestGuard } from "./guest-guard";

describe("route guards", () => {
	const isLoggedIn = signal(false);
	const user = signal<User | null>(null);
	const isAdmin = computed(() => user()?.role === "admin");
	const loadUser = vi.fn<() => Observable<User>>();

	beforeEach(() => {
		isLoggedIn.set(false);
		user.set(null);
		loadUser.mockReset();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{
					provide: AuthService,
					useValue: { isLoggedIn, user, isAdmin, loadUser }
				}
			]
		});
	});

	function run(guard: CanActivateFn, url = "/") {
		return TestBed.runInInjectionContext(() =>
			guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
		);
	}

	function urlOf(result: unknown): string {
		expect(result).toBeInstanceOf(UrlTree);
		return TestBed.inject(Router).serializeUrl(result as UrlTree);
	}

	describe("authGuard", () => {
		it("lets a signed in user through", () => {
			isLoggedIn.set(true);

			expect(run(authGuard, "/403")).toBe(true);
		});

		it("sends a guest to login keeping the requested url as returnUrl", () => {
			expect(urlOf(run(authGuard, "/403?from=home"))).toBe(
				"/login?returnUrl=%2F403%3Ffrom%3Dhome"
			);
		});
	});

	describe("adminGuard", () => {
		function account(role: User["role"]): User {
			return { id: "1", name: "Ada", email: "ada@arqueo.local", role };
		}

		it("lets only an admin through and sends the rest to 403", () => {
			user.set(account("admin"));
			expect(run(adminGuard)).toBe(true);

			user.set(account("user"));
			expect(urlOf(run(adminGuard))).toBe("/403");
			expect(loadUser).not.toHaveBeenCalled();
		});

		it("loads a missing profile before deciding", async () => {
			loadUser.mockImplementation(() => {
				user.set(account("user"));
				return of(account("user"));
			});

			const result = run(adminGuard) as Observable<unknown>;

			expect(urlOf(await firstValueFrom(result))).toBe("/403");
		});

		it("sends to the account, which offers a retry, if the profile fails", async () => {
			loadUser.mockReturnValue(throwError(() => new Error("offline")));

			const result = run(adminGuard) as Observable<unknown>;

			expect(urlOf(await firstValueFrom(result))).toBe("/account");
		});
	});

	describe("guestGuard", () => {
		it("lets a guest see the login page", () => {
			expect(run(guestGuard, "/login")).toBe(true);
		});

		it("sends a signed in user to the home page", () => {
			isLoggedIn.set(true);

			expect(urlOf(run(guestGuard, "/login"))).toBe("/");
		});
	});
});
