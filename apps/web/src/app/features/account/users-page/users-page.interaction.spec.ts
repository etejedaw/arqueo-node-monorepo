import "@testing-library/jest-dom/vitest";

import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting,
	type TestRequest
} from "@angular/common/http/testing";
import {
	ApplicationRef,
	ChangeDetectionStrategy,
	Component
} from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { errorInterceptor } from "../../../core/interceptors/error-interceptor";
import {
	type Contact,
	type ContactLink,
	type UserAccount
} from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { UiToastContainer } from "../../../shared/ui";
import { UsersPage } from "./users-page";

@Component({
	selector: "app-users-host",
	imports: [UsersPage, UiToastContainer],
	template: `<app-users-page /><ui-toast-container />`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class UsersHost {}

const NOW = "2026-12-08T12:00:00.000Z";
const USERS = "/api/v1/admin/users";
const CONTACTS = "/api/v1/contacts";
const LINKS = "/api/v1/contact-links";
const PASSWORD = "clave-de-la-api";

function account(
	id: string,
	name: string,
	overrides: Partial<UserAccount> = {}
): UserAccount {
	return {
		id,
		name,
		email: `${id}@correo.cl`,
		isAdmin: false,
		createdAt: NOW,
		updatedAt: NOW,
		deletedAt: null,
		...overrides
	};
}

function contact(id: string, name: string, email: string | null = null) {
	return {
		id,
		name,
		alias: null,
		email,
		createdAt: NOW,
		updatedAt: NOW,
		deletedAt: null
	};
}

describe("Users interaction", () => {
	let httpTesting: HttpTestingController;
	let users: UserAccount[];
	let contacts: Contact[];
	let links: ContactLink[];
	let sent: { method: string; url: string; body: unknown }[];
	let failures: Record<string, { status: number; code: string }>;

	function answer(req: TestRequest) {
		const { method, url, body } = req.request;
		if (method !== "GET") {
			sent.push({ method, url, body });
		}
		const failure = failures[`${method} ${url}`];
		if (failure) {
			return req.flush(
				{
					statusCode: failure.status,
					code: failure.code,
					message: "No"
				},
				{ status: failure.status, statusText: "Error" }
			);
		}
		if (method === "GET") {
			const lists: Record<string, object[]> = {
				[USERS]: users,
				[CONTACTS]: contacts,
				[LINKS]: links
			};
			return req.flush(structuredClone(lists[url]));
		}
		const [id, action] = url
			.split("/")
			.slice(url.startsWith(USERS) ? 5 : 4);
		if (url.startsWith(LINKS)) {
			links = links.filter(({ contactId }) => contactId !== id);
			if (method === "PUT") {
				links.push({ contactId: id, userId: body.userId });
				return req.flush(links.at(-1) ?? null);
			}
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		if (method === "POST" && !id) {
			users.push({ ...account("u-new", ""), ...body });
			return req.flush({ id: "u-new", ...body, password: PASSWORD });
		}
		if (action === "reset-password") {
			return req.flush({ password: PASSWORD });
		}
		const target = users.find(user => user.id === id);
		if (!target) {
			throw new Error(`Unexpected request: ${method} ${url}`);
		}
		if (method === "DELETE") {
			users = users.filter(user => user !== target);
		} else if (action) {
			target.deletedAt = action === "deactivate" ? NOW : null;
		} else {
			return req.flush(Object.assign(target, body));
		}
		return req.flush(null, { status: 204, statusText: "No Content" });
	}

	function answerPending() {
		for (let round = 0; round < 10; round++) {
			const pending = httpTesting
				.match(() => true)
				.filter(req => !req.cancelled);
			if (pending.length === 0) {
				return;
			}
			pending.forEach(answer);
		}
	}

	async function untilVisible(assertion: () => void) {
		await waitFor(() => {
			TestBed.tick();
			answerPending();
			assertion();
		});
	}

	async function renderUsers() {
		const { fixture } = await render(UsersHost, {
			providers: [
				provideHttpClient(withInterceptors([errorInterceptor])),
				provideHttpClientTesting()
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				testBed.inject(AuthService).loadUser().subscribe();
				httpTesting.expectOne("/api/v1/users/me").flush({
					id: "u-ada",
					name: "Ada",
					email: "u-ada@correo.cl",
					role: "admin"
				});
			}
		});
		TestBed.inject(ApplicationRef).components.push(fixture.componentRef);
		return userEvent.setup();
	}

	function rows() {
		return within(
			screen.getByRole("list", { name: "Usuarios" })
		).getAllByRole("listitem");
	}

	async function openMenu(
		user: ReturnType<typeof userEvent.setup>,
		name: string
	) {
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: `Acciones de ${name}` })
			).toBeInTheDocument()
		);
		await user.click(
			screen.getByRole("button", { name: `Acciones de ${name}` })
		);
		return within(await screen.findByRole("menu"));
	}

	async function choose(
		user: ReturnType<typeof userEvent.setup>,
		name: string,
		action: string
	) {
		const menu = await openMenu(user, name);
		await user.click(menu.getByRole("menuitem", { name: action }));
	}

	async function openCreation(user: ReturnType<typeof userEvent.setup>) {
		await untilVisible(() => expect(rows().length).toBeGreaterThan(0));
		await user.click(screen.getByRole("button", { name: "Nuevo usuario" }));
		return within(
			await screen.findByRole("dialog", { name: "Nuevo usuario" })
		);
	}

	beforeEach(() => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
		sent = [];
		failures = {};
		users = [
			account("u-pedro", "Pedro", { deletedAt: NOW }),
			account("u-camila", "Camila"),
			account("u-ada", "Ada", { isAdmin: true })
		];
		contacts = [
			contact("c-cami", "La Cami"),
			contact("c-prici", "Prici", "prici@correo.cl")
		];
		links = [{ contactId: "c-cami", userId: "u-camila" }];
	});

	afterEach(() => {
		answerPending();
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("lists the active accounts first, with their role, state and contact", async () => {
		await renderUsers();
		expect(screen.getByText("Cargando los usuarios")).toBeInTheDocument();

		await untilVisible(() =>
			expect(rows()[1]).toHaveTextContent(/Vinculado con La Cami/)
		);

		expect(rows()[0]).toHaveTextContent(/Ada.*Tú.*Administrador/);
		expect(rows()[1]).toHaveTextContent(/Camila/);
		expect(rows()[2]).toHaveTextContent(/Pedro.*Desactivado/);
	});

	it("only lets the own account be edited, without its role", async () => {
		const user = await renderUsers();
		const menu = await openMenu(user, "Ada");
		expect(
			menu.getAllByRole("menuitem").map(item => item.textContent)
		).toHaveLength(1);

		await user.click(menu.getByRole("menuitem", { name: "Editar" }));
		const editor = within(
			await screen.findByRole("dialog", { name: "Editar usuario" })
		);
		await user.click(
			editor.getByRole("checkbox", { name: "Administrador" })
		);
		await user.clear(editor.getByLabelText("Nombre"));
		await user.type(editor.getByLabelText("Nombre"), "Ada L.");
		await user.click(
			editor.getByRole("button", { name: "Guardar cambios" })
		);

		await untilVisible(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
		);
		expect(sent).toEqual([
			{ method: "PATCH", url: `${USERS}/u-ada`, body: { name: "Ada L." } }
		]);
		expect(TestBed.inject(AuthService).user()?.name).toBe("Ada L.");
	});

	it("creates an account from a contact, links it and shows the password once", async () => {
		const user = await renderUsers();
		const editor = await openCreation(user);
		expect(
			editor.queryByRole("radio", { name: "La Cami" })
		).not.toBeInTheDocument();

		await user.click(editor.getByRole("button", { name: "Crear usuario" }));
		expect(editor.getByText("Escribe el nombre.")).toBeInTheDocument();
		expect(editor.getByText("Escribe el email.")).toBeInTheDocument();
		await user.type(editor.getByLabelText("Nombre"), "Priscila");
		await user.click(editor.getByRole("radio", { name: "Prici" }));
		expect(editor.getByLabelText("Nombre")).toHaveValue("Priscila");
		expect(editor.getByLabelText("Email")).toHaveValue("prici@correo.cl");
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(screen.getByText(/Vinculada con Prici/)).toBeInTheDocument()
		);
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();
		expect(sent).toEqual([
			{
				method: "POST",
				url: USERS,
				body: {
					name: "Priscila",
					email: "prici@correo.cl",
					isAdmin: false
				}
			},
			{
				method: "PUT",
				url: `${LINKS}/c-prici`,
				body: { userId: "u-new" }
			}
		]);

		await user.click(screen.getByRole("button", { name: "Listo" }));
		await untilVisible(() => expect(rows()).toHaveLength(4));
		expect(screen.queryByText(PASSWORD)).not.toBeInTheDocument();
	});

	it("keeps the password in sight when the link fails, and retries only the link", async () => {
		const user = await renderUsers();
		failures[`PUT ${LINKS}/c-prici`] = {
			status: 500,
			code: "INTERNAL_ERROR"
		};
		const editor = await openCreation(user);
		await user.click(editor.getByRole("radio", { name: "Prici" }));
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(
				screen.getByText(/La cuenta quedó creada, pero/)
			).toBeInTheDocument()
		);
		await user.keyboard("{Escape}");
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();

		failures = {};
		await user.click(
			screen.getByRole("button", { name: "Reintentar el vínculo" })
		);
		await untilVisible(() =>
			expect(screen.getByText(/Vinculada con Prici/)).toBeInTheDocument()
		);
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();
		expect(sent.map(({ method }) => method)).toEqual([
			"POST",
			"PUT",
			"PUT"
		]);
	});

	it("keeps the form open when the email is taken", async () => {
		const user = await renderUsers();
		failures[`POST ${USERS}`] = {
			status: 409,
			code: "EMAIL_ALREADY_IN_USE"
		};
		const editor = await openCreation(user);
		await user.type(editor.getByLabelText("Nombre"), "Pedro");
		await user.type(editor.getByLabelText("Email"), "U-Pedro@correo.cl");
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(
				screen.getByText(/Ya hay un usuario con ese email/)
			).toBeInTheDocument()
		);
		expect(editor.getByLabelText("Email")).toHaveValue("U-Pedro@correo.cl");
		expect(sent[0].body).toMatchObject({ email: "u-pedro@correo.cl" });
	});

	it("resets a password after confirming and shows the new one once", async () => {
		const user = await renderUsers();
		await choose(user, "Camila", "Resetear contraseña");
		await user.click(
			await screen.findByRole("button", { name: "Resetear contraseña" })
		);

		await untilVisible(() =>
			expect(screen.getByText(PASSWORD)).toBeInTheDocument()
		);
		expect(sent).toEqual([
			{
				method: "POST",
				url: `${USERS}/u-camila/reset-password`,
				body: null
			}
		]);
		await user.click(screen.getByRole("button", { name: "Listo" }));
		await waitFor(() =>
			expect(screen.queryByText(PASSWORD)).not.toBeInTheDocument()
		);
	});

	it("deactivates and reactivates, and reports the last admin", async () => {
		const user = await renderUsers();
		await choose(user, "Pedro", "Reactivar");
		await untilVisible(() =>
			expect(rows()[2]).not.toHaveTextContent(/Desactivado/)
		);

		failures[`PATCH ${USERS}/u-camila/deactivate`] = {
			status: 409,
			code: "LAST_ADMIN"
		};
		await choose(user, "Camila", "Desactivar");
		await untilVisible(() =>
			expect(
				screen.getByText(
					"La instancia no puede quedar sin un administrador activo."
				)
			).toBeInTheDocument()
		);
		expect(rows()[1]).not.toHaveTextContent(/Desactivado/);
	});

	it("deletes only after saying that the finances go too", async () => {
		const user = await renderUsers();
		await choose(user, "Camila", "Borrar");
		const dialog = await screen.findByRole("dialog", {
			name: "Borrar la cuenta de Camila"
		});
		expect(dialog).toHaveTextContent(/todas sus finanzas/);
		expect(sent).toEqual([]);

		await user.click(
			within(dialog).getByRole("button", {
				name: "Borrar cuenta y finanzas"
			})
		);

		await untilVisible(() => expect(rows()).toHaveLength(2));
		expect(sent).toEqual([
			{ method: "DELETE", url: `${USERS}/u-camila`, body: null }
		]);
	});

	it("unlinks an account and links it with another contact", async () => {
		const user = await renderUsers();
		await untilVisible(() =>
			expect(rows()[1]).toHaveTextContent(/La Cami/)
		);
		await choose(user, "Camila", "Desvincular del contacto");
		await untilVisible(() =>
			expect(rows()[1]).not.toHaveTextContent(/La Cami/)
		);

		await choose(user, "Camila", "Vincular con un contacto");
		const dialog = within(
			await screen.findByRole("dialog", {
				name: "Vincular con un contacto"
			})
		);
		await user.click(dialog.getByRole("button", { name: "Vincular" }));
		expect(dialog.getByRole("alert")).toHaveTextContent(
			"Elige un contacto."
		);
		await user.click(dialog.getByRole("radio", { name: "Prici" }));
		await user.click(dialog.getByRole("button", { name: "Vincular" }));

		await untilVisible(() =>
			expect(rows()[1]).toHaveTextContent(/Vinculado con Prici/)
		);
	});

	it("still manages the accounts when the contacts cannot be loaded", async () => {
		failures[`GET ${LINKS}`] = { status: 500, code: "INTERNAL_ERROR" };
		const user = await renderUsers();
		await untilVisible(() =>
			expect(
				screen.getByText(/No pudimos cargar tus contactos/)
			).toBeInTheDocument()
		);

		const menu = await openMenu(user, "Camila");

		expect(
			menu.getByRole("menuitem", { name: "Resetear contraseña" })
		).toBeInTheDocument();
		expect(
			menu.queryByRole("menuitem", { name: /incular/ })
		).not.toBeInTheDocument();
	});

	it("offers a retry when the accounts cannot be loaded", async () => {
		failures[`GET ${USERS}`] = { status: 500, code: "INTERNAL_ERROR" };
		const user = await renderUsers();
		await untilVisible(() =>
			expect(
				screen.getByText(/No pudimos cargar los usuarios/)
			).toBeInTheDocument()
		);

		failures = {};
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await untilVisible(() => expect(rows()).toHaveLength(3));
	});
});
