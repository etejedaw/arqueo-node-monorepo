import "@testing-library/jest-dom/vitest";

import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { type Routes } from "@angular/router";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { Subject } from "rxjs";

import { type User } from "../core/models";
import { AuthService } from "../core/services/auth";
import { type Theme, ThemeService } from "../core/services/theme";
import { ToastService } from "../core/services/toast";
import { Layout } from "./layout";

@Component({ template: "" })
class EmptyPage {}

const routes: Routes = [
	{ path: "months/:year/:month", component: EmptyPage },
	{ path: "contacts", component: EmptyPage }
];

describe("Layout", () => {
	const user = signal<User | null>(null);
	let logout$: Subject<void>;
	const auth = { user, logout: vi.fn() };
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
				{ provide: AuthService, useValue: auth },
				{ provide: ThemeService, useValue: themes },
				{ provide: ToastService, useValue: toasts }
			]
		});
	}

	function mainNavigation() {
		return within(screen.getByRole("navigation", { name: "Principal" }));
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

	it("puts the page in a focusable main landmark reachable from the skip link", async () => {
		await renderLayout();

		expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
		expect(
			screen.getByRole("link", { name: "Saltar al contenido" })
		).toHaveAttribute("href", "#main-content");
	});

	it("links to the book and the contacts from the main navigation", async () => {
		await renderLayout();

		expect(
			mainNavigation().getByRole("link", { name: "Libro" })
		).toHaveAttribute("href", "/");
		expect(
			mainNavigation().getByRole("link", { name: "Contactos" })
		).toHaveAttribute("href", "/contacts");
	});

	it("marks the book as the current page while a month is open", async () => {
		await renderLayout("/months/2026/12");

		expect(
			mainNavigation().getByRole("link", { name: "Libro" })
		).toHaveAttribute("aria-current", "page");
		expect(
			mainNavigation().getByRole("link", { name: "Contactos" })
		).not.toHaveAttribute("aria-current");
	});

	it("marks the contacts as the current page on the contacts screen", async () => {
		await renderLayout("/contacts");

		expect(
			mainNavigation().getByRole("link", { name: "Contactos" })
		).toHaveAttribute("aria-current", "page");
		expect(
			mainNavigation().getByRole("link", { name: "Libro" })
		).not.toHaveAttribute("aria-current");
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
