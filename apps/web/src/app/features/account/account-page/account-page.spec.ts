import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { RouterOutlet, type Routes } from "@angular/router";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type User } from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { ConnectedApps } from "../components/connected-apps/connected-apps";
import { ProfileForm } from "../components/profile-form/profile-form";
import { AccountPage } from "./account-page";

const CONNECTIONS_URL = "/api/v1/oauth/connections";

const ada: User = {
	id: "1",
	name: "Ada Lovelace",
	email: "ada@arqueo.local",
	role: "user"
};

const routes: Routes = [
	{
		path: "account",
		component: AccountPage,
		children: [
			{ path: "profile", component: ProfileForm },
			{ path: "integrations", component: ConnectedApps }
		]
	}
];

@Component({ imports: [RouterOutlet], template: "<router-outlet />" })
class TestShell {}

describe("AccountPage", () => {
	let httpTesting: HttpTestingController;

	async function renderPage(profileLoaded: boolean, profile = ada) {
		await render(TestShell, {
			routes,
			initialRoute: "/account/profile",
			providers: [provideHttpClient(), provideHttpClientTesting()],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				if (profileLoaded) {
					testBed.inject(AuthService).loadUser().subscribe();
					httpTesting.expectOne("/api/v1/users/me").flush(profile);
				}
			}
		});
	}

	afterEach(() => {
		httpTesting.verify();
	});

	it("links to its sections and marks the open one, without asking for the profile again", async () => {
		await renderPage(true);
		const sections = within(
			screen.getByRole("navigation", { name: "Secciones de Mi cuenta" })
		);

		expect(
			sections.getAllByRole("link").map(link => link.getAttribute("href"))
		).toEqual([
			"/account/profile",
			"/account/security",
			"/account/activity",
			"/account/integrations",
			"/account/releases"
		]);
		expect(
			await screen.findByRole("region", { name: "Tus datos" })
		).toBeInTheDocument();
		expect(sections.getByRole("link", { name: "Perfil" })).toHaveAttribute(
			"aria-current",
			"page"
		);

		await userEvent
			.setup()
			.click(sections.getByRole("link", { name: "Integraciones" }));

		expect(
			await screen.findByRole("region", { name: "Apps conectadas" })
		).toBeInTheDocument();
		expect(
			sections.getByRole("link", { name: "Perfil" })
		).not.toHaveAttribute("aria-current");
		httpTesting.expectOne(CONNECTIONS_URL).flush([]);
	});

	it("offers the users only to an admin", async () => {
		await renderPage(true, { ...ada, role: "admin" });

		expect(
			within(
				screen.getByRole("navigation", {
					name: "Secciones de Mi cuenta"
				})
			).getByRole("link", { name: "Usuarios" })
		).toHaveAttribute("href", "/account/users");
	});

	it("loads the profile when it is missing and offers a retry if that fails", async () => {
		const clicker = userEvent.setup();
		await renderPage(false);
		expect(screen.getByRole("status")).toHaveTextContent(
			"Cargando tu cuenta"
		);

		httpTesting
			.expectOne("/api/v1/users/me")
			.flush(null, { status: 500, statusText: "Server Error" });
		await clicker.click(
			await screen.findByRole("button", { name: "Reintentar" })
		);
		TestBed.tick();
		httpTesting.expectOne("/api/v1/users/me").flush(ada);

		expect(await screen.findByLabelText("Nombre")).toHaveValue(
			"Ada Lovelace"
		);
	});
});
