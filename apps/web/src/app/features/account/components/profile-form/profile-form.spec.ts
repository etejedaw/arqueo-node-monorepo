import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type User } from "../../../../core/models";
import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { ProfileForm } from "./profile-form";

const PROFILE_URL = "/api/v1/users/me";

const ada: User = {
	id: "1",
	name: "Ada Lovelace",
	email: "ada@arqueo.local",
	role: "user"
};

describe("ProfileForm", () => {
	let httpTesting: HttpTestingController;
	const toast = { success: vi.fn(), info: vi.fn(), error: vi.fn() };

	async function renderForm() {
		await render(ProfileForm, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: toast }
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				testBed.inject(AuthService).loadUser().subscribe();
				httpTesting.expectOne(PROFILE_URL).flush(ada);
			}
		});
		return userEvent.setup();
	}

	function nameField() {
		return screen.getByLabelText("Nombre");
	}

	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("shows the email as text that only the administrator changes", async () => {
		await renderForm();

		expect(screen.getByText("ada@arqueo.local")).toBeInTheDocument();
		expect(
			screen.getByText(/solo lo puede cambiar el administrador/i)
		).toBeInTheDocument();
		expect(screen.getAllByRole("textbox")).toEqual([nameField()]);
	});

	it("saves the trimmed name once and updates the signed in user", async () => {
		const clicker = await renderForm();

		await clicker.clear(nameField());
		await clicker.type(nameField(), "  Ada King {Enter}{Enter}");

		const request = httpTesting.expectOne(PROFILE_URL);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({ name: "Ada King" });
		request.flush({ ...ada, name: "Ada King" });

		expect(
			await screen.findByRole("button", { name: "Guardar nombre" })
		).not.toHaveAttribute("aria-busy");
		expect(nameField()).toHaveValue("Ada King");
		expect(TestBed.inject(AuthService).user()?.name).toBe("Ada King");
		expect(toast.success).toHaveBeenCalledTimes(1);
	});

	it("sends nothing when the name did not change", async () => {
		const clicker = await renderForm();

		await clicker.type(nameField(), "  {Enter}");

		httpTesting.expectNone(PROFILE_URL);
		expect(toast.info).toHaveBeenCalledWith("No hay cambios que guardar.");
	});

	it.each([
		["blank", "   ", "Escribe tu nombre."],
		["too long", "a".repeat(81), "Usa como máximo 80 caracteres."]
	])("rejects a %s name and focuses it", async (_case, name, message) => {
		const clicker = await renderForm();

		await clicker.clear(nameField());
		await clicker.type(nameField(), name);
		await clicker.click(
			screen.getByRole("button", { name: "Guardar nombre" })
		);

		httpTesting.expectNone(PROFILE_URL);
		expect(nameField()).toHaveAccessibleDescription(message);
		expect(nameField()).toHaveFocus();
	});

	it("counts an emoji as one character, like the API", async () => {
		const clicker = await renderForm();
		const name = "😀".repeat(80);

		await clicker.clear(nameField());
		await clicker.type(nameField(), `${name}{Enter}`);

		const request = httpTesting.expectOne(PROFILE_URL);
		expect(request.request.body).toEqual({ name });
		request.flush({ ...ada, name });
	});

	it("keeps what was typed when the save fails", async () => {
		const clicker = await renderForm();

		await clicker.type(nameField(), " King{Enter}");
		httpTesting
			.expectOne(PROFILE_URL)
			.flush(null, { status: 500, statusText: "Server Error" });

		expect(toast.error).toHaveBeenCalledWith(
			"No se pudo guardar tu nombre. Inténtalo de nuevo."
		);
		expect(nameField()).toHaveValue("Ada Lovelace King");
		expect(TestBed.inject(AuthService).user()).toEqual(ada);
	});
});
