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

import { ToastService } from "../../../core/services/toast";
import { SecurityPage } from "./security-page";

const SESSIONS_URL = "/api/v1/users/me/sessions";

describe("SecurityPage", () => {
	it("refreshes the devices after the password changes, because the others were closed", async () => {
		await render(SecurityPage, {
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: { success: vi.fn() } }
			]
		});
		const httpTesting = TestBed.inject(HttpTestingController);
		httpTesting.expectOne(SESSIONS_URL).flush([]);
		const clicker = userEvent.setup();

		await clicker.type(
			screen.getByLabelText("Contraseña actual"),
			"OldPass123"
		);
		await clicker.type(
			screen.getByLabelText("Contraseña nueva"),
			"Arriendo-475000"
		);
		await clicker.type(
			screen.getByLabelText("Confirmar contraseña nueva"),
			"Arriendo-475000{Enter}"
		);
		httpTesting
			.expectOne("/api/v1/users/me/password")
			.flush(null, { status: 204, statusText: "No Content" });
		TestBed.tick();

		httpTesting.expectOne(SESSIONS_URL).flush([]);
		httpTesting.verify();
	});
});
