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
const POLICY =
	"De 8 a 15 caracteres: solo letras sin tilde ni ñ y números, sin espacios ni símbolos.";

const ada: User = {
	id: "1",
	name: "Ada Lovelace",
	email: "ada@arqueo.local",
	role: "user"
};

describe("PasswordForm", () => {
	let httpTesting: HttpTestingController;
	const navigate = vi.fn();
	const toast = { warning: vi.fn(), error: vi.fn() };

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

	function passwordField() {
		return screen.getByLabelText("Contraseña nueva");
	}

	function repeatedField() {
		return screen.getByLabelText("Repetir contraseña");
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

	it("explains the policy and the closed sessions before sending", async () => {
		await renderForm();

		await waitFor(() =>
			expect(passwordField()).toHaveAccessibleDescription(POLICY)
		);
		expect(submitButton()).toHaveAccessibleDescription(
			/se cierran todas tus sesiones, también esta/i
		);
	});

	it("tells password managers which account gets the new password", async () => {
		const { container } = await renderForm();

		expect(
			container.querySelector('input[autocomplete="username"]')
		).toHaveValue("ada@arqueo.local");
		expect(passwordField()).toHaveAttribute("autocomplete", "new-password");
		expect(repeatedField()).toHaveAttribute("autocomplete", "new-password");
	});

	it.each([
		["", "Escribe la contraseña nueva."],
		["corta12", "Usa al menos 8 caracteres."],
		["dieciseis1234567", "Usa como máximo 15 caracteres."],
		["contraseña1", "Usa solo letras sin tilde ni ñ"],
		["con espacio1", "Usa solo letras sin tilde ni ñ"],
		["simbolos-123", "Usa solo letras sin tilde ni ñ"]
	])("rejects %j without calling the API", async (password, message) => {
		const { clicker } = await renderForm();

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

		await clicker.type(passwordField(), "Arriendo475000");
		await clicker.type(repeatedField(), "Arriendo475001{Enter}");

		httpTesting.expectNone(PASSWORD_URL);
		expect(repeatedField()).toHaveAccessibleDescription(
			"Las contraseñas no coinciden."
		);
		expect(repeatedField()).toHaveFocus();
	});

	it("sends one request and leaves as a guest once it succeeds", async () => {
		const { clicker } = await renderForm();
		const auth = TestBed.inject(AuthService);

		await clicker.type(passwordField(), "Arriendo475000");
		await clicker.type(repeatedField(), "Arriendo475000{Enter}{Enter}");
		const request = httpTesting.expectOne(PASSWORD_URL);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({ password: "Arriendo475000" });
		expect(auth.isLoggedIn()).toBe(true);
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(auth.isLoggedIn()).toBe(false);
		expect(auth.user()).toBeNull();
		expect(auth.closedByPasswordChange()).toBe(true);
		expect(navigate).toHaveBeenCalledWith(["/login"]);
	});

	it("renews an expired token, changes the password and still closes the session", async () => {
		const { clicker } = await renderForm();
		const auth = TestBed.inject(AuthService);

		await clicker.type(passwordField(), "Arriendo475000");
		await clicker.type(repeatedField(), "Arriendo475000{Enter}");
		httpTesting
			.expectOne(PASSWORD_URL)
			.flush(null, { status: 401, statusText: "Unauthorized" });
		httpTesting.expectOne(REFRESH_URL).flush({ accessToken: "access-2" });
		const retry = httpTesting.expectOne(PASSWORD_URL);
		expect(retry.request.headers.get("Authorization")).toBe(
			"Bearer access-2"
		);
		retry.flush(null, { status: 204, statusText: "No Content" });

		expect(auth.isLoggedIn()).toBe(false);
		expect(auth.closedByPasswordChange()).toBe(true);
	});

	it("keeps the session and the fields when there were too many changes", async () => {
		const { clicker } = await renderForm();

		await clicker.type(passwordField(), "Arriendo475000");
		await clicker.type(repeatedField(), "Arriendo475000{Enter}");
		httpTesting
			.expectOne(PASSWORD_URL)
			.flush(null, { status: 429, statusText: "Too Many Requests" });

		await waitFor(() =>
			expect(submitButton()).not.toHaveAttribute("aria-busy")
		);
		expect(toast.warning).toHaveBeenCalledTimes(1);
		expect(toast.error).not.toHaveBeenCalled();
		expect(passwordField()).toHaveValue("Arriendo475000");
		expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
	});

	it("reveals both passwords on demand", async () => {
		const { clicker } = await renderForm();

		await clicker.click(
			screen.getByRole("button", { name: "Mostrar contraseñas" })
		);

		expect(passwordField()).toHaveAttribute("type", "text");
		expect(repeatedField()).toHaveAttribute("type", "text");
	});
});
