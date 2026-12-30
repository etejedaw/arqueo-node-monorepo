import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router, RouterOutlet } from "@angular/router";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { guestGuard } from "../../../core/guards/guest-guard";
import { AuthService } from "../../../core/services/auth";
import { Login } from "../login/login";
import { RecoverPassword } from "./recover-password";

@Component({
	selector: "app-recover-host",
	imports: [RouterOutlet],
	template: `<router-outlet />`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class RecoverHost {}

const URL = "/api/v1/auth/recover-password";
const PASSWORD = "Arriendo-475000";
const INVALID_LINK = {
	statusCode: 400,
	code: "INVALID_PASSWORD_LINK",
	message: "No"
};

describe("RecoverPassword interaction", () => {
	let httpTesting: HttpTestingController;

	async function renderPage(initialRoute = "/recover-password#token=abc") {
		await render(RecoverHost, {
			providers: [provideHttpClient(), provideHttpClientTesting()],
			routes: [
				{ path: "recover-password", component: RecoverPassword },
				{
					path: "login",
					component: Login,
					canActivate: [guestGuard]
				}
			],
			initialRoute: router => router.parseUrl(initialRoute)
		});
		httpTesting = TestBed.inject(HttpTestingController);
		return userEvent.setup();
	}

	function passwordField() {
		return screen.getByLabelText("Contraseña nueva");
	}

	function repeatedField() {
		return screen.getByLabelText("Confirmar contraseña nueva");
	}

	afterEach(() => {
		httpTesting.verify();
	});

	it("saves the password once, forgets the open session and goes to the login with a notice", async () => {
		const user = await renderPage();
		const auth = TestBed.inject(AuthService);
		auth.login({ email: "ada@arqueo.test", password: "x" }).subscribe();
		httpTesting
			.expectOne("/api/v1/auth/login")
			.flush({ accessToken: "access-1" });

		await user.type(passwordField(), PASSWORD);
		await user.type(repeatedField(), `${PASSWORD}{Enter}{Enter}`);
		const request = httpTesting.expectOne(URL);
		expect(request.request.body).toEqual({
			token: "abc",
			password: PASSWORD
		});
		expect(request.request.withCredentials).toBe(true);
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(
			await screen.findByText(/Guardamos tu contraseña nueva/)
		).toBeInTheDocument();
		expect(TestBed.inject(Router).url).toBe("/login");
		expect(auth.isLoggedIn()).toBe(false);
	});

	it("marks the rules while the password is written and sends nothing until they are met", async () => {
		const user = await renderPage();

		await user.type(passwordField(), "Arriendo");
		expect(
			screen.getByText("Entre 8 y 15 caracteres").closest("li")
		).toHaveTextContent("(cumplido)");
		expect(screen.getByText("Un número").closest("li")).toHaveTextContent(
			"(pendiente)"
		);
		await user.click(
			screen.getByRole("button", { name: "Guardar contraseña" })
		);

		httpTesting.expectNone(URL);
		expect(passwordField()).toHaveFocus();
		expect(passwordField()).toHaveAccessibleDescription(
			expect.stringContaining("Revisa los requisitos que faltan.")
		);
	});

	it("points at a password with personal data and lets the same link be used again", async () => {
		const user = await renderPage();

		await user.type(passwordField(), "Lovelace-2026");
		await user.type(repeatedField(), "Lovelace-2026{Enter}");
		httpTesting.expectOne(URL).flush(
			{
				statusCode: 422,
				code: "VALIDATION_FAILED",
				message: "No",
				details: [{ field: "password", messages: ["No"] }]
			},
			{ status: 422, statusText: "Unprocessable Entity" }
		);

		await waitFor(() =>
			expect(passwordField()).toHaveAccessibleDescription(
				expect.stringContaining("No puede tener tu nombre ni tu email.")
			)
		);
		expect(passwordField()).toHaveFocus();

		await user.clear(passwordField());
		await user.clear(repeatedField());
		await user.type(passwordField(), PASSWORD);
		await user.type(repeatedField(), `${PASSWORD}{Enter}`);
		httpTesting
			.expectOne(URL)
			.flush(null, { status: 204, statusText: "No Content" });
		await screen.findByText(/Guardamos tu contraseña nueva/);
	});

	it("offers another link when this one no longer works, and accepts a new one in the same tab", async () => {
		const user = await renderPage();

		await user.type(passwordField(), PASSWORD);
		await user.type(repeatedField(), `${PASSWORD}{Enter}`);
		httpTesting
			.expectOne(URL)
			.flush(INVALID_LINK, { status: 400, statusText: "Bad Request" });

		const heading = await screen.findByRole("heading", {
			name: "Este enlace ya no sirve"
		});
		await waitFor(() => expect(heading).toHaveFocus());
		expect(
			screen.getByRole("link", { name: "Pedir otro enlace" })
		).toHaveAttribute("href", "/forgot-password");

		await TestBed.inject(Router).navigateByUrl(
			"/recover-password#token=other"
		);
		expect(await screen.findByLabelText("Contraseña nueva")).toHaveValue(
			""
		);
	});

	it.each(["/recover-password", "/recover-password#token="])(
		"treats %s as a link that does not work",
		async route => {
			await renderPage(route);

			expect(
				screen.getByRole("heading", {
					name: "Este enlace ya no sirve"
				})
			).toBeInTheDocument();
		}
	);

	it("ignores an invalid link once the user went back to the login", async () => {
		const user = await renderPage();
		await user.type(passwordField(), PASSWORD);
		await user.type(repeatedField(), `${PASSWORD}{Enter}`);
		const request = httpTesting.expectOne(URL);

		await user.click(
			screen.getByRole("link", { name: "Volver a iniciar sesión" })
		);
		await screen.findByLabelText("Email");
		request.flush(INVALID_LINK, {
			status: 400,
			statusText: "Bad Request"
		});

		await new Promise(resolve => setTimeout(resolve, 20));
		expect(TestBed.inject(Router).url).toBe("/login");
	});

	it("explains a server failure and keeps what was written", async () => {
		const user = await renderPage();

		await user.type(passwordField(), PASSWORD);
		await user.type(repeatedField(), `${PASSWORD}{Enter}`);
		httpTesting
			.expectOne(URL)
			.flush(null, { status: 500, statusText: "Server Error" });

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"No pudimos guardar la contraseña."
		);
		expect(passwordField()).toHaveValue(PASSWORD);
	});
});
