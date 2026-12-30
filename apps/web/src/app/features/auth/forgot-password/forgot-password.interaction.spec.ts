import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { ForgotPassword } from "./forgot-password";

const URL = "/api/v1/auth/forgot-password";
const EMAIL = "ada@arqueo.test";

describe("ForgotPassword interaction", () => {
	let httpTesting: HttpTestingController;
	let leavePage: () => void;

	async function renderPage() {
		const { fixture } = await render(ForgotPassword, {
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting()
			]
		});
		httpTesting = TestBed.inject(HttpTestingController);
		leavePage = () => fixture.destroy();
		return userEvent.setup();
	}

	function emailField() {
		return screen.getByLabelText("Email");
	}

	afterEach(() => {
		httpTesting.verify();
	});

	it("asks for the link once and says to check the email without confirming that the account exists", async () => {
		const user = await renderPage();

		await user.type(emailField(), `${EMAIL}{Enter}{Enter}`);
		const request = httpTesting.expectOne(URL);
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toEqual({ email: EMAIL });
		request.flush(null, { status: 202, statusText: "Accepted" });

		const heading = await screen.findByRole("heading", {
			name: "Revisa tu correo"
		});
		await waitFor(() => expect(heading).toHaveFocus());
		expect(screen.getByText(/Si hay una cuenta activa/)).toHaveTextContent(
			EMAIL
		);

		await user.click(
			screen.getByRole("button", { name: "Pedir otro enlace" })
		);
		expect(emailField()).toHaveValue(EMAIL);
	});

	it.each([
		["", "Ingresa tu email."],
		["ada", "Ingresa un email válido."]
	])("does not send %j", async (email, message) => {
		const user = await renderPage();

		if (email) {
			await user.type(emailField(), email);
		}
		await user.click(screen.getByRole("button", { name: "Enviar enlace" }));

		httpTesting.expectNone(URL);
		expect(emailField()).toHaveAccessibleDescription(message);
		expect(emailField()).toHaveFocus();
	});

	it("says who can help when the instance sends no email", async () => {
		const user = await renderPage();

		await user.type(emailField(), `${EMAIL}{Enter}`);
		httpTesting
			.expectOne(URL)
			.flush(
				{ statusCode: 503, code: "MAIL_DISABLED", message: "No" },
				{ status: 503, statusText: "Service Unavailable" }
			);

		expect(
			await screen.findByRole("heading", {
				name: "Pide ayuda para entrar"
			})
		).toBeInTheDocument();
		expect(
			screen.getByText(/Pídele a quien lo administra/)
		).toBeInTheDocument();
		expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
	});

	it("ignores the answer once the user left the page", async () => {
		const user = await renderPage();
		await user.type(emailField(), `${EMAIL}{Enter}`);
		const request = httpTesting.expectOne(URL);

		leavePage();

		expect(() =>
			request.flush(null, { status: 202, statusText: "Accepted" })
		).not.toThrow();
		await new Promise(resolve => setTimeout(resolve, 20));
	});

	it("explains a limit inline until the email changes", async () => {
		const user = await renderPage();

		await user.type(emailField(), `${EMAIL}{Enter}`);
		httpTesting
			.expectOne(URL)
			.flush(
				{ statusCode: 429, code: "TOO_MANY_REQUESTS", message: "No" },
				{ status: 429, statusText: "Too Many Requests" }
			);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Demasiados intentos."
		);
		await user.type(emailField(), "x");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});
