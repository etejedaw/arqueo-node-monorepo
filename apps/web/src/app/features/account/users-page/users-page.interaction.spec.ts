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
	type PasswordReset,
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
		sharedByEmail: false,
		createdAt: NOW,
		updatedAt: NOW,
		deletedAt: null
	};
}

describe("Users interaction", () => {
	let httpTesting: HttpTestingController;
	let users: UserAccount[];
	let contacts: Contact[];
	let sent: { method: string; url: string; body: unknown }[];
	let resetAnswer: PasswordReset;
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
				[CONTACTS]: contacts
			};
			return req.flush(structuredClone(lists[url]));
		}
		const [id, action] = url
			.split("/")
			.slice(url.startsWith(USERS) ? 5 : 4);
		if (url.startsWith(CONTACTS)) {
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		if (method === "POST" && !id) {
			users.push({ ...account("u-new", ""), ...body });
			return req.flush({ id: "u-new", ...body, password: PASSWORD });
		}
		if (action === "reset-password") {
			return req.flush(resetAnswer);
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
		resetAnswer = { password: PASSWORD };
		users = [
			account("u-pedro", "Pedro", { deletedAt: NOW }),
			account("u-camila", "Camila"),
			account("u-ada", "Ada", { isAdmin: true })
		];
		contacts = [
			contact("c-cami", "La Cami"),
			contact("c-prici", "Prici", "prici@correo.cl")
		];
	});

	afterEach(() => {
		answerPending();
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("lists the active accounts first, with their role and state", async () => {
		await renderUsers();
		expect(screen.getByText("Cargando los usuarios")).toBeInTheDocument();

		await untilVisible(() => expect(rows()).toHaveLength(3));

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

	async function createWithPriciEmail(
		user: ReturnType<typeof userEvent.setup>
	) {
		const editor = await openCreation(user);
		await user.type(editor.getByLabelText("Nombre"), "Priscila");
		await user.type(editor.getByLabelText("Email"), "Prici@correo.cl");
		return editor;
	}

	const CREATION = {
		method: "POST",
		url: USERS,
		body: { name: "Priscila", email: "prici@correo.cl", isAdmin: false }
	};
	const SHARING = {
		method: "PUT",
		url: `${CONTACTS}/c-prici/sharing`,
		body: null
	};
	const SHARE_LABEL = "Compartirle lo que Prici tiene contigo";

	it("creates an account, shares with it when asked and shows the password once", async () => {
		const user = await renderUsers();
		const editor = await openCreation(user);
		expect(
			editor.queryByRole("checkbox", { name: SHARE_LABEL })
		).not.toBeInTheDocument();
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));
		expect(editor.getByText("Escribe el nombre.")).toBeInTheDocument();
		expect(editor.getByText("Escribe el email.")).toBeInTheDocument();
		await user.type(editor.getByLabelText("Nombre"), "Priscila");
		await user.type(editor.getByLabelText("Email"), "Prici@correo.cl");
		await user.click(editor.getByRole("checkbox", { name: SHARE_LABEL }));
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(screen.getByText(/Ya puede ver/)).toBeInTheDocument()
		);
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();
		expect(sent).toEqual([CREATION, SHARING]);

		await user.click(screen.getByRole("button", { name: "Listo" }));
		await untilVisible(() => expect(rows()).toHaveLength(4));
		expect(screen.queryByText(PASSWORD)).not.toBeInTheDocument();
	});

	it("shares nothing unless it is asked, and forgets it when the email changes", async () => {
		const user = await renderUsers();
		const editor = await createWithPriciEmail(user);
		const email = editor.getByLabelText("Email");
		await user.click(editor.getByRole("checkbox", { name: SHARE_LABEL }));
		await user.type(email, "x");
		await user.type(email, "{Backspace}");
		expect(
			editor.getByRole("checkbox", { name: SHARE_LABEL })
		).not.toBeChecked();

		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(screen.getByText(PASSWORD)).toBeInTheDocument()
		);
		expect(sent).toEqual([CREATION]);
	});

	it("says when the contact is already shared", async () => {
		contacts[1].sharedByEmail = true;
		const user = await renderUsers();
		const editor = await createWithPriciEmail(user);

		expect(editor.getByText(/Ya compartes con Prici/)).toBeInTheDocument();
		expect(
			editor.queryByRole("checkbox", { name: SHARE_LABEL })
		).not.toBeInTheDocument();
	});

	it("keeps the password in sight when sharing fails, and retries only that", async () => {
		const user = await renderUsers();
		failures[`PUT ${SHARING.url}`] = {
			status: 500,
			code: "INTERNAL_ERROR"
		};
		const editor = await createWithPriciEmail(user);
		await user.click(editor.getByRole("checkbox", { name: SHARE_LABEL }));
		await user.click(editor.getByRole("button", { name: "Crear usuario" }));
		await untilVisible(() =>
			expect(
				screen.getByText(/La cuenta quedó creada, pero/)
			).toBeInTheDocument()
		);
		await user.keyboard("{Escape}");
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();

		failures = {};
		await user.click(screen.getByRole("button", { name: "Reintentar" }));

		await untilVisible(() =>
			expect(screen.getByText(/Ya puede ver/)).toBeInTheDocument()
		);
		expect(screen.getByText(PASSWORD)).toBeInTheDocument();
		expect(sent).toEqual([CREATION, SHARING, SHARING]);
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

	it("says where the link was sent and how long it lasts when the instance sends email", async () => {
		resetAnswer = {
			emailedTo: "u-camila@correo.cl",
			expiresInHours: 24
		};
		const user = await renderUsers();
		await choose(user, "Camila", "Resetear contraseña");
		await user.click(
			await screen.findByRole("button", { name: "Resetear contraseña" })
		);

		await untilVisible(() =>
			expect(
				screen.getByRole("dialog", { name: "Enlace enviado" })
			).toBeInTheDocument()
		);
		const dialog = screen.getByRole("dialog", { name: "Enlace enviado" });
		expect(dialog).toHaveTextContent("u-camila@correo.cl");
		expect(dialog).toHaveTextContent("Vence en 24 horas");
		expect(dialog).not.toHaveTextContent(PASSWORD);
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

	it("still creates accounts when the contacts cannot be loaded", async () => {
		failures[`GET ${CONTACTS}`] = { status: 500, code: "INTERNAL_ERROR" };
		const user = await renderUsers();
		const editor = await createWithPriciEmail(user);

		await user.click(editor.getByRole("button", { name: "Crear usuario" }));

		await untilVisible(() =>
			expect(screen.getByText(PASSWORD)).toBeInTheDocument()
		);
		expect(sent).toEqual([CREATION]);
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
