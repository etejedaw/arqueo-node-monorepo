import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting,
	type TestRequest
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import {
	type ActivityEvent,
	type AuditedEvent,
	type UserRole
} from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { ToastService } from "../../../core/services/toast";
import { ActivityPage } from "./activity-page";

const OWN_URL = "/api/v1/users/me/security-events";
const ALL_URL = "/api/v1/admin/security-events";
const USERS_URL = "/api/v1/admin/users";
const SERVER_ERROR = { status: 500, statusText: "Server Error" };

function event(id: string): ActivityEvent {
	return {
		id,
		type: "login_succeeded",
		createdAt: "2026-12-28T17:05:00.000Z",
		ip: "203.0.113.10",
		userAgent: null,
		appName: null,
		appHost: null,
		changedFields: null,
		byAdmin: false
	};
}

function audited(id: string): AuditedEvent {
	return {
		...event(id),
		email: null,
		account: { id: "u-1", name: "Ada", email: "ada@arqueo.test" },
		accountDeleted: false,
		actor: null,
		actorDeleted: false
	};
}

describe("ActivityPage", () => {
	const toast = { error: vi.fn(), success: vi.fn() };
	let httpTesting: HttpTestingController;

	async function renderPage(role: UserRole = "user") {
		await render(ActivityPage, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideRouter([]),
				{ provide: ToastService, useValue: toast }
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				testBed.inject(AuthService).loadUser().subscribe();
				httpTesting.expectOne("/api/v1/users/me").flush({
					id: "u-1",
					name: "Ada",
					email: "ada@arqueo.test",
					role
				});
			}
		});
		return userEvent.setup();
	}

	function requestTo(url: string): TestRequest {
		TestBed.tick();
		return httpTesting.expectOne(({ url: asked }) => asked === url);
	}

	function answer(
		url: string,
		events: ActivityEvent[],
		nextCursor: string | null = null
	): string {
		const request = requestTo(url);
		request.flush({ events, nextCursor });
		return request.request.params.toString();
	}

	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("shows the own activity to a user, without the options of an admin", async () => {
		await renderPage();
		expect(screen.getByText("Cargando la actividad")).toBeInTheDocument();

		expect(answer(OWN_URL, [event("e-1")])).toBe("");

		expect(await screen.findByText("Iniciaste sesión")).toBeInTheDocument();
		expect(screen.getByText("Se muestra 1 registro")).toBeInTheDocument();
		expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("combobox", { name: "Cuenta" })
		).not.toBeInTheDocument();
	});

	it("explains an empty activity", async () => {
		await renderPage();
		answer(OWN_URL, []);

		expect(
			await screen.findByText(/Todavía no hay actividad/)
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Quitar los filtros" })
		).not.toBeInTheDocument();
	});

	it("filters by type and offers to remove the filters when nothing matches", async () => {
		const user = await renderPage();
		answer(OWN_URL, [event("e-1")]);

		await user.selectOptions(
			screen.getByRole("combobox", { name: "Tipo" }),
			"Intentos fallidos"
		);
		expect(answer(OWN_URL, [])).toBe("type=login_failed");
		expect(
			await screen.findByText(/No hay actividad con esos filtros/)
		).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Quitar los filtros" })
		);
		expect(answer(OWN_URL, [event("e-1")])).toBe("");
		expect(screen.getByRole("combobox")).toHaveDisplayValue("Todos");
	});

	it("filters by day", async () => {
		const user = await renderPage();
		answer(OWN_URL, [event("e-1")]);

		await user.click(screen.getByRole("button", { name: /^Desde/ }));
		await user.click(await screen.findByRole("button", { name: "Hoy" }));

		expect(answer(OWN_URL, [])).toMatch(/^from=\d{4}-\d{2}-\d{2}$/);
	});

	it("adds the next page once and moves the focus to the list at the end", async () => {
		const user = await renderPage();
		answer(OWN_URL, [event("e-1")], "e-1");

		await user.dblClick(
			await screen.findByRole("button", { name: "Cargar más" })
		);
		expect(answer(OWN_URL, [event("e-2")])).toBe("cursor=e-1");

		await waitFor(() =>
			expect(screen.getAllByRole("listitem")).toHaveLength(2)
		);
		expect(
			screen.queryByRole("button", { name: "Cargar más" })
		).not.toBeInTheDocument();
		expect(screen.getByRole("list", { name: "Actividad" })).toHaveFocus();
	});

	it("drops a slow page of the previous filters", async () => {
		const user = await renderPage();
		answer(OWN_URL, [event("e-1")], "e-1");
		await user.click(
			await screen.findByRole("button", { name: "Cargar más" })
		);
		const slow = requestTo(OWN_URL);

		await user.selectOptions(
			screen.getByRole("combobox", { name: "Tipo" }),
			"Inicios de sesión"
		);
		answer(OWN_URL, [event("e-3")]);
		slow.flush({ events: [event("e-2")], nextCursor: null });

		await waitFor(() =>
			expect(screen.getAllByRole("listitem")).toHaveLength(1)
		);
	});

	it("keeps what it shows when the next page fails", async () => {
		const user = await renderPage();
		answer(OWN_URL, [event("e-1")], "e-1");
		await user.click(
			await screen.findByRole("button", { name: "Cargar más" })
		);
		requestTo(OWN_URL).flush(null, SERVER_ERROR);

		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		expect(
			screen.getByRole("button", { name: "Cargar más" })
		).toBeInTheDocument();
	});

	it("offers to retry when it cannot load, instead of the empty state", async () => {
		const user = await renderPage();
		requestTo(OWN_URL).flush(null, SERVER_ERROR);

		await user.click(
			await screen.findByRole("button", { name: "Reintentar" })
		);
		answer(OWN_URL, [event("e-1")]);

		expect(await screen.findByText("Iniciaste sesión")).toBeInTheDocument();
	});

	it("lets an admin see every account and filter by one", async () => {
		const user = await renderPage("admin");
		answer(OWN_URL, []);

		await user.click(
			screen.getByRole("radio", { name: "Todas las cuentas" })
		);
		requestTo(USERS_URL).flush([
			{
				id: "u-2",
				name: "Grace",
				email: "grace@arqueo.test",
				deletedAt: "2026-12-01T12:00:00.000Z"
			},
			{
				id: "u-1",
				name: "Ada",
				email: "ada@arqueo.test",
				deletedAt: null
			}
		]);
		answer(ALL_URL, [audited("e-1")]);
		expect(
			await screen.findByText("Ada (ada@arqueo.test)", { selector: "p" })
		).toBeInTheDocument();

		await user.selectOptions(
			screen.getByRole("combobox", { name: "Cuenta" }),
			"Grace (grace@arqueo.test) · desactivada"
		);
		expect(answer(ALL_URL, [])).toBe("userId=u-2");

		await user.click(screen.getByRole("radio", { name: "Mi cuenta" }));
		expect(answer(OWN_URL, [])).toBe("");
	});

	it("still shows the activity when the accounts cannot be loaded", async () => {
		const user = await renderPage("admin");
		answer(OWN_URL, []);
		await user.click(
			screen.getByRole("radio", { name: "Todas las cuentas" })
		);
		requestTo(USERS_URL).flush(null, SERVER_ERROR);
		answer(ALL_URL, [audited("e-1")]);

		expect(await screen.findByRole("listitem")).toBeInTheDocument();
		expect(
			screen.getByText("No pudimos cargar la lista de cuentas.")
		).toBeInTheDocument();
	});
});
