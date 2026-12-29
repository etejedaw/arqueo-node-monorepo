import "@testing-library/jest-dom/vitest";

import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { authInterceptor } from "../../../../core/interceptors/auth-interceptor";
import { errorInterceptor } from "../../../../core/interceptors/error-interceptor";
import { type User } from "../../../../core/models";
import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { PasswordForm } from "./password-form";

const PASSWORD_URL = "/api/v1/users/me/password";
const REFRESH_URL = "/api/v1/auth/refresh";
const CURRENT = "OldPass123";

const ada: User = {
	id: "1",
	name: "Ada Lovelace",
	email: "ada@arqueo.local",
	role: "user"
};

describe("PasswordForm", () => {
	let httpTesting: HttpTestingController;
	const navigate = vi.fn();
	const toast = { success: vi.fn(), warning: vi.fn(), error: vi.fn() };

	async function renderForm() {
		const { container } = await render(PasswordForm, {
			providers: [
				provideHttpClient(
					withInterceptors([authInterceptor, errorInterceptor])
				),
				provideHttpClientTesting(),
				{ provide: Router, useValue: { navigate } },
				{ provide: ToastService, useValue: toast }
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				const auth = testBed.inject(AuthService);
				auth.login({ email: ada.email, password: "old" }).subscribe();
				httpTesting
					.expectOne("/api/v1/auth/login")
					.flush({ accessToken: "access-1" });
				auth.loadUser().subscribe();
				httpTesting.expectOne("/api/v1/users/me").flush(ada);
			}
		});
		return { container, clicker: userEvent.setup() };
	}

	function currentField() {
		return screen.getByLabelText("Contraseña actual");
	}

	function rule(label: string) {
		return screen.getByText(label).closest("li");
	}

	function passwordField() {
		return screen.getByLabelText("Contraseña nueva");
	}

	function repeatedField() {
		return screen.getByLabelText("Confirmar contraseña nueva");
	}

	function submitButton() {
		return screen.getByRole("button", { name: /cambiar contraseña/i });
	}

	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("navigator", { ...navigator, locks: undefined });
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("marks each rule while the password is written, and unmarks it when it breaks", async () => {
		const { clicker } = await renderForm();
		const length = "Entre 8 y 15 caracteres";
		const letters = "Una mayúscula y una minúscula";
		const digit = "Un número";
		const symbol = "Un símbolo, como - ! # o ?";
		const personal = "Sin tu nombre ni tu email";
		const match = "Las dos contraseñas coinciden";
		for (const label of [length, letters, digit, symbol, personal, match]) {
			expect(rule(label)).toHaveTextContent("(pendiente)");
		}

		await clicker.type(passwordField(), "Arriendo");
		for (const label of [length, letters, personal]) {
			expect(rule(label)).toHaveTextContent("(cumplido)");
		}
		for (const label of [digit, symbol, match]) {
			expect(rule(label)).toHaveTextContent("(pendiente)");
		}

		await clicker.type(passwordField(), "-1");
		await clicker.type(repeatedField(), "Arriendo-1");
		for (const label of [digit, symbol, match]) {
			expect(rule(label)).toHaveTextContent("(cumplido)");
		}

		await clicker.type(passwordField(), "-ADA-2027");
		expect(rule(length)).toHaveTextContent("(pendiente)");
		expect(rule(personal)).toHaveTextContent("(pendiente)");
		expect(repeatedField()).toHaveAccessibleDescription(
			"Las contraseñas no coinciden."
		);
	});

	it("tells password managers which account gets the new password", async () => {
		const { container } = await renderForm();

		expect(
			container.querySelector('input[autocomplete="username"]')
		).toHaveValue("ada@arqueo.local");
		expect(currentField()).toHaveAttribute(
			"autocomplete",
			"current-password"
		);
		expect(passwordField()).toHaveAttribute("autocomplete", "new-password");
		expect(repeatedField()).toHaveAttribute("autocomplete", "new-password");
	});

	it.each([
		["", "Escribe la contraseña nueva."],
		["Cor-t12", "Revisa los requisitos que faltan."],
		["Dieciseis-123456", "Revisa los requisitos que faltan."],
		["arriendo-2026", "Revisa los requisitos que faltan."],
		["ARRIENDO-2026", "Revisa los requisitos que faltan."],
		["Arriendo-marzo", "Revisa los requisitos que faltan."],
		["Arriendo 2026", "Revisa los requisitos que faltan."],
		["Lovelace-2026", "Revisa los requisitos que faltan."]
	])("rejects %j without calling the API", async (password, message) => {
		const { clicker } = await renderForm();

		await clicker.type(currentField(), CURRENT);
		if (password) {
			await clicker.type(passwordField(), password);
			await clicker.type(repeatedField(), password);
		}
		await clicker.click(submitButton());

		httpTesting.expectNone(PASSWORD_URL);
		expect(passwordField()).toHaveAccessibleDescription(
			expect.stringContaining(message)
		);
		expect(passwordField()).toHaveFocus();
	});

	it("asks for the same password twice", async () => {
		const { clicker } = await renderForm();

		await clicker.type(currentField(), CURRENT);
		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475001{Enter}");

		httpTesting.expectNone(PASSWORD_URL);
		expect(repeatedField()).toHaveAccessibleDescription(
			"Las contraseñas no coinciden."
		);
		expect(repeatedField()).toHaveFocus();
	});

	it("asks for the current password", async () => {
		const { clicker } = await renderForm();

		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475000{Enter}");

		httpTesting.expectNone(PASSWORD_URL);
		expect(currentField()).toHaveAccessibleDescription(
			"Escribe tu contraseña actual."
		);
		expect(currentField()).toHaveFocus();
	});

	it("sends one request, empties the fields and stays in the session", async () => {
		const { clicker } = await renderForm();

		await clicker.type(currentField(), CURRENT);
		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475000{Enter}{Enter}");
		const request = httpTesting.expectOne(PASSWORD_URL);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({
			currentPassword: CURRENT,
			password: "Arriendo-475000"
		});
		request.flush(null, { status: 204, statusText: "No Content" });

		await waitFor(() => expect(currentField()).toHaveValue(""));
		expect(passwordField()).toHaveValue("");
		expect(repeatedField()).toHaveValue("");
		expect(passwordField()).not.toHaveAttribute("aria-invalid");
		expect(toast.success).toHaveBeenCalledExactlyOnceWith(
			"Cambiaste tu contraseña y cerramos tus otras sesiones."
		);
		expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
		expect(navigate).not.toHaveBeenCalled();
	});

	it("points at a wrong current password until it is changed, without a toast", async () => {
		const { clicker } = await renderForm();

		await clicker.type(currentField(), CURRENT);
		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475000{Enter}");
		httpTesting.expectOne(PASSWORD_URL).flush(
			{
				statusCode: 400,
				code: "CURRENT_PASSWORD_INCORRECT",
				message: "The current password is incorrect"
			},
			{ status: 400, statusText: "Bad Request" }
		);

		await waitFor(() =>
			expect(currentField()).toHaveAccessibleDescription(
				"Esa no es tu contraseña actual."
			)
		);
		expect(currentField()).toHaveFocus();
		expect(passwordField()).toHaveValue("Arriendo-475000");
		expect(toast.error).not.toHaveBeenCalled();

		await clicker.type(currentField(), "4");
		expect(currentField()).not.toHaveAttribute("aria-invalid");
	});

	it("renews an expired token, changes the password and stays in the session", async () => {
		const { clicker } = await renderForm();
		const auth = TestBed.inject(AuthService);

		await clicker.type(currentField(), CURRENT);
		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475000{Enter}");
		httpTesting
			.expectOne(PASSWORD_URL)
			.flush(null, { status: 401, statusText: "Unauthorized" });
		httpTesting.expectOne(REFRESH_URL).flush({ accessToken: "access-2" });
		const retry = httpTesting.expectOne(PASSWORD_URL);
		expect(retry.request.headers.get("Authorization")).toBe(
			"Bearer access-2"
		);
		retry.flush(null, { status: 204, statusText: "No Content" });

		expect(auth.isLoggedIn()).toBe(true);
	});

	it("keeps the session and the fields when there were too many changes", async () => {
		const { clicker } = await renderForm();

		await clicker.type(currentField(), CURRENT);
		await clicker.type(passwordField(), "Arriendo-475000");
		await clicker.type(repeatedField(), "Arriendo-475000{Enter}");
		httpTesting
			.expectOne(PASSWORD_URL)
			.flush(null, { status: 429, statusText: "Too Many Requests" });

		await waitFor(() =>
			expect(submitButton()).not.toHaveAttribute("aria-busy")
		);
		expect(toast.warning).toHaveBeenCalledTimes(1);
		expect(toast.error).not.toHaveBeenCalled();
		expect(passwordField()).toHaveValue("Arriendo-475000");
		expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
	});

	it("reveals the passwords on demand", async () => {
		const { clicker } = await renderForm();

		await clicker.click(
			screen.getByRole("button", { name: "Mostrar contraseñas" })
		);

		expect(currentField()).toHaveAttribute("type", "text");
		expect(passwordField()).toHaveAttribute("type", "text");
		expect(repeatedField()).toHaveAttribute("type", "text");
	});
});
