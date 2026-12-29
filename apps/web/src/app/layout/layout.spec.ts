import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { Component, computed, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { type Routes } from "@angular/router";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { Subject } from "rxjs";

import { type User } from "../core/models";
import { AmountsService } from "../core/services/amounts";
import { AuthService } from "../core/services/auth";
import { type Theme, ThemeService } from "../core/services/theme";
import { ToastService } from "../core/services/toast";
import { Layout } from "./layout";

@Component({ template: "" })
class EmptyPage {}

const routes: Routes = [
	{ path: "months/:year/:month", component: EmptyPage },
	{ path: "contacts", component: EmptyPage },
	{ path: "debts", component: EmptyPage },
	{ path: "account", component: EmptyPage }
];

describe("Layout", () => {
	const user = signal<User | null>(null);
	let logout$: Subject<void>;
	const auth = {
		user,
		isAdmin: computed(() => user()?.role === "admin"),
		logout: vi.fn()
	};
	const toasts = { registerTemplate: vi.fn(), unregisterTemplate: vi.fn() };
	const theme = signal<Theme>("arqueo-dia");
	const themes = {
		theme,
		toggle: vi.fn(() =>
			theme.update(current =>
				current === "arqueo-dia" ? "arqueo-noche" : "arqueo-dia"
			)
		)
	};

	async function renderLayout(initialRoute = "/months/2026/12") {
		return render(Layout, {
			routes,
			initialRoute,
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: AuthService, useValue: auth },
				{ provide: ThemeService, useValue: themes },
				{ provide: ToastService, useValue: toasts }
			]
		});
	}

	function topNavigation() {
		return within(
			within(screen.getByRole("banner")).getByRole("navigation", {
				name: "Principal"
			})
		);
	}

	function bottomNavigation() {
		const banner = screen.getByRole("banner");
		const bottom = screen
			.getAllByRole("navigation", { name: "Principal" })
			.find(navigation => !banner.contains(navigation));
		if (!bottom) {
			throw new Error("Bottom navigation not found");
		}
		return within(bottom);
	}

	function mainNavigations() {
		return [topNavigation(), bottomNavigation()];
	}

	beforeEach(() => {
		user.set({
			id: "1",
			name: "Ada Lovelace",
			email: "ada@arqueo.local",
			role: "user"
		});
		logout$ = new Subject();
		auth.logout.mockReset().mockReturnValue(logout$);
		toasts.registerTemplate.mockReset();
		theme.set("arqueo-dia");
		themes.toggle.mockClear();
	});

	afterEach(() => {
		logout$.complete();
	});

	it("shows the brand linking home, the user's name with its initial and the logout button", async () => {
		await renderLayout();

		expect(
			screen.getByRole("link", { name: "Arqueo, inicio" })
		).toHaveAttribute("href", "/");
		expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
		expect(screen.getByText("A")).toHaveAttribute("aria-hidden", "true");
		expect(
			screen.getByRole("button", { name: "Cerrar sesión" })
		).toBeInTheDocument();
	});

	it("tells only an admin about a new version", async () => {
		const { fixture } = await renderLayout();
		const httpTesting = TestBed.inject(HttpTestingController);
		httpTesting.expectNone("/api/v1/releases/update");
		httpTesting.expectOne("/api/v1/debts").flush([]);

		user.update(current => current && { ...current, role: "admin" });
		fixture.detectChanges();
		httpTesting
			.expectOne("/api/v1/releases/update")
			.flush({ installedVersion: "1.1.0", availableVersion: "1.2.0" });

		expect(
			await screen.findByRole("region", {
				name: "Versión nueva disponible"
			})
		).toBeInTheDocument();
		httpTesting.verify();
	});

	it("puts the page in a focusable main landmark reachable from the skip link", async () => {
		await renderLayout();

		expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
		expect(
			screen.getByRole("link", { name: "Saltar al contenido" })
		).toHaveAttribute("href", "#main-content");
	});

	it("links to the book and the contacts from the top bar and the bottom bar", async () => {
		await renderLayout();

		for (const navigation of mainNavigations()) {
			expect(
				navigation.getByRole("link", { name: "Libro" })
			).toHaveAttribute("href", "/");
			expect(
				navigation.getByRole("link", { name: "Contactos" })
			).toHaveAttribute("href", "/contacts");
		}
	});

	it("shows what the user owes only when someone linked them", async () => {
		const { fixture } = await renderLayout("/debts");
		for (const navigation of mainNavigations()) {
			expect(
				navigation.queryByRole("link", { name: "Lo que debo" })
			).not.toBeInTheDocument();
		}

		TestBed.inject(HttpTestingController)
			.expectOne("/api/v1/debts")
			.flush([{ id: "d-1", name: "Esteban" }]);
		fixture.detectChanges();

		for (const navigation of mainNavigations()) {
			const link = navigation.getByRole("link", { name: "Lo que debo" });
			expect(link).toHaveAttribute("href", "/debts");
			expect(link).toHaveAttribute("aria-current", "page");
		}
	});

	it("hides what the user owes when it cannot be loaded", async () => {
		await renderLayout();

		TestBed.inject(HttpTestingController)
			.expectOne("/api/v1/debts")
			.flush(null, { status: 500, statusText: "Server Error" });

		expect(
			topNavigation().queryByRole("link", { name: "Lo que debo" })
		).not.toBeInTheDocument();
	});

	it("shows the top navigation from sm up and the bottom bar only below sm", async () => {
		await renderLayout();

		expect(
			within(screen.getByRole("banner")).getByRole("navigation", {
				name: "Principal"
			})
		).toHaveClass("max-sm:hidden");
		const banner = screen.getByRole("banner");
		const bottom = screen
			.getAllByRole("navigation", { name: "Principal" })
			.find(navigation => !banner.contains(navigation));
		expect(bottom).toHaveClass("sm:hidden");
	});

	it("marks the book as the current page while a month is open", async () => {
		await renderLayout("/months/2026/12");

		for (const navigation of mainNavigations()) {
			expect(
				navigation.getByRole("link", { name: "Libro" })
			).toHaveAttribute("aria-current", "page");
			expect(
				navigation.getByRole("link", { name: "Contactos" })
			).not.toHaveAttribute("aria-current");
		}
	});

	it("marks the contacts as the current page on the contacts screen", async () => {
		await renderLayout("/contacts");

		for (const navigation of mainNavigations()) {
			expect(
				navigation.getByRole("link", { name: "Contactos" })
			).toHaveAttribute("aria-current", "page");
			expect(
				navigation.getByRole("link", { name: "Libro" })
			).not.toHaveAttribute("aria-current");
		}
	});

	it("links the user's name to the account and marks it only while it is open", async () => {
		const clicker = userEvent.setup();
		await renderLayout("/contacts");
		const link = screen.getByRole("link", {
			name: "Mi cuenta, Ada Lovelace"
		});
		expect(link).toHaveAttribute("href", "/account");
		expect(link).not.toHaveAttribute("aria-current");

		await clicker.click(link);

		await waitFor(() =>
			expect(link).toHaveAttribute("aria-current", "page")
		);
		for (const navigation of mainNavigations()) {
			expect(
				navigation.getByRole("link", { name: "Contactos" })
			).not.toHaveAttribute("aria-current");
		}
	});

	it("shows the new name and initial as soon as the user changes", async () => {
		await renderLayout();

		user.update(current => current && { ...current, name: "Grace Hopper" });

		expect(
			await screen.findByRole("link", { name: "Mi cuenta, Grace Hopper" })
		).toHaveTextContent("Grace HopperG");
	});

	it("shows and hides the amounts of every screen from the top bar", async () => {
		const clicker = userEvent.setup();
		await renderLayout();
		const amounts = TestBed.inject(AmountsService);
		expect(amounts.hidden()).toBe(false);

		await clicker.click(
			screen.getByRole("button", { name: "Ocultar montos" })
		);
		expect(amounts.hidden()).toBe(true);

		await clicker.click(
			screen.getByRole("button", { name: "Mostrar montos" })
		);
		expect(amounts.hidden()).toBe(false);
	});

	it("names the theme button after the mode it switches to", async () => {
		const clicker = userEvent.setup();
		const { fixture } = await renderLayout();

		await clicker.click(
			screen.getByRole("button", { name: "Cambiar a modo noche" })
		);
		fixture.detectChanges();

		expect(themes.toggle).toHaveBeenCalledTimes(1);
		expect(
			screen.getByRole("button", { name: "Cambiar a modo día" })
		).toBeInTheDocument();
	});

	it("mounts the single toast container", async () => {
		await renderLayout();

		expect(toasts.registerTemplate).toHaveBeenCalledTimes(1);
	});

	it("logs out once even when the button is pressed repeatedly", async () => {
		const clicker = userEvent.setup();
		await renderLayout();
		const button = screen.getByRole("button", { name: "Cerrar sesión" });

		await clicker.tripleClick(button);

		expect(auth.logout).toHaveBeenCalledTimes(1);
		expect(button).toHaveAttribute("aria-busy", "true");
		logout$.next();
		logout$.complete();
	});

	it("leaves the name out while the profile is not loaded", async () => {
		user.set(null);
		await renderLayout();

		expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
		expect(TestBed.inject(AuthService)).toBe(auth);
	});
});
