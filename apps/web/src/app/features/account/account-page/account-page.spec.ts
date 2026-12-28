import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type User } from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { AccountPage } from "./account-page";

const CONNECTIONS_URL = "/api/v1/oauth/connections";

const ada: User = {
	id: "1",
	name: "Ada Lovelace",
	email: "ada@arqueo.local",
	role: "user"
};

describe("AccountPage", () => {
	let httpTesting: HttpTestingController;

	async function renderPage(profileLoaded: boolean) {
		await render(AccountPage, {
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting()
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				if (profileLoaded) {
					testBed.inject(AuthService).loadUser().subscribe();
					httpTesting.expectOne("/api/v1/users/me").flush(ada);
				}
			}
		});
	}

	afterEach(() => {
		httpTesting.verify();
	});

	it("shows the profile, the password and the connected apps without asking for the profile again", async () => {
		await renderPage(true);

		expect(
			screen.getByRole("heading", { level: 1, name: "Mi cuenta" })
		).toBeInTheDocument();
		expect(
			screen.getByRole("region", { name: "Tus datos" })
		).toBeInTheDocument();
		expect(
			screen.getByRole("region", { name: "Cambiar la contraseña" })
		).toBeInTheDocument();
		expect(
			screen.getByRole("region", { name: "Apps conectadas" })
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Ver novedades" })
		).toHaveAttribute("href", "/releases");
		httpTesting.expectOne(CONNECTIONS_URL).flush([]);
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
		httpTesting.expectOne(CONNECTIONS_URL).flush([]);
	});
});
