import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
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
import { RouterOutlet } from "@angular/router";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { provideAppLocale } from "../../core/locale/app-locale";
import { type ContactSummary } from "../../core/models";
import { UiToastContainer } from "../../shared/ui";
import { ContactSummaryPage } from "./contact-summary-page/contact-summary-page";
import { MonthContactsPage } from "./month-contacts-page/month-contacts-page";
import { restoreCanvas, stubCanvas } from "./testing/canvas-double";
import {
	lastEmailFixture,
	lineFixture,
	PRICI_ID,
	summaryFixture
} from "./testing/contact-summary-fixtures";

@Component({
	selector: "app-contact-summary-host",
	imports: [RouterOutlet, UiToastContainer],
	template: `<router-outlet /><ui-toast-container />`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class ContactSummaryHost {}

const MONTH_URL = "/api/v1/periods/2026/12";
const LIST_PATH = "/months/2026/12/contacts";
const SUMMARY_PATH = `${LIST_PATH}/${PRICI_ID}`;

describe("Contact summary interaction", () => {
	let httpTesting: HttpTestingController;
	let stored: ContactSummary | null;
	let monthExists: boolean;
	let serverDown: boolean;
	let sentBodies: unknown[];
	let deletedIds: string[];
	let emailsSent: number;
	let writtenTexts: string[];

	beforeEach(() => {
		stored = summaryFixture();
		monthExists = true;
		serverDown = false;
		sentBodies = [];
		deletedIds = [];
		emailsSent = 0;
		({ writtenTexts } = stubCanvas());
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
		answerPending();
		httpTesting.verify();
		restoreCanvas();
		vi.unstubAllGlobals();
	});

	function failure(req: TestRequest, status: number, code: string) {
		req.flush(
			{ statusCode: status, code, message: code },
			{ status, statusText: code }
		);
	}

	function recalculate(summary: ContactSummary) {
		const { adjustments, shared, owed } = summary;
		adjustments.subtotal = adjustments.lines.reduce(
			(sum, line) => sum + line.amount,
			0
		);
		summary.total = shared.subtotal + owed.subtotal + adjustments.subtotal;
	}

	function answer(req: TestRequest) {
		const { method, url, body } = req.request;
		if (serverDown) {
			return failure(req, 500, "INTERNAL_ERROR");
		}
		if (!monthExists) {
			return failure(req, 404, "PERIOD_NOT_FOUND");
		}
		if (method === "GET" && url === `${MONTH_URL}/contact-summaries`) {
			return req.flush(
				stored ? [{ contact: stored.contact, total: stored.total }] : []
			);
		}
		if (
			method === "GET" &&
			url === `${MONTH_URL}/contacts/${PRICI_ID}/summary`
		) {
			return stored
				? req.flush(structuredClone(stored))
				: failure(req, 404, "CONTACT_NOT_FOUND");
		}
		if (
			method === "POST" &&
			url === `${MONTH_URL}/contacts/${PRICI_ID}/summary/email`
		) {
			emailsSent += 1;
			if (stored) {
				stored.lastEmail = lastEmailFixture({ cc: body.cc });
			}
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		if (stored && method === "POST" && url === `${MONTH_URL}/adjustments`) {
			sentBodies.push(body);
			const created = {
				id: "a-new",
				description: body.description,
				amount: body.amount,
				sortOrder: 1
			};
			stored.adjustments.lines.push(created);
			recalculate(stored);
			return req.flush(created, { status: 201, statusText: "Created" });
		}
		const id = url.split(`${MONTH_URL}/adjustments/`)[1];
		const target = stored?.adjustments.lines.find(line => line.id === id);
		if (stored && target && method === "PATCH") {
			sentBodies.push(body);
			Object.assign(target, body);
			recalculate(stored);
			return req.flush(target);
		}
		if (stored && target && method === "DELETE") {
			deletedIds.push(id);
			stored.adjustments.lines = stored.adjustments.lines.filter(
				line => line !== target
			);
			recalculate(stored);
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		throw new Error(`Unexpected request: ${method} ${url}`);
	}

	function answerPending() {
		let pending = httpTesting.match(() => true);
		while (pending.length > 0) {
			pending.filter(req => !req.cancelled).forEach(answer);
			pending = httpTesting.match(() => true);
		}
	}

	function untilVisible(assertion: () => void) {
		return waitFor(() => {
			answerPending();
			assertion();
		});
	}

	async function open(path: string) {
		const { fixture } = await render(ContactSummaryHost, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideAppLocale()
			],
			routes: [
				{
					path: "months/:year/:month/contacts",
					component: MonthContactsPage
				},
				{
					path: "months/:year/:month/contacts/:contactId",
					component: ContactSummaryPage
				}
			],
			initialRoute: path
		});
		TestBed.inject(ApplicationRef).components.push(fixture.componentRef);
		httpTesting = TestBed.inject(HttpTestingController);
		return userEvent.setup();
	}

	function group(name: string) {
		return within(screen.getByRole("region", { name }));
	}

	it("goes from the contacts of the month to the summary of one of them", async () => {
		const user = await open(LIST_PATH);
		expect(screen.getByRole("status")).toHaveTextContent(
			"Cargando los contactos"
		);
		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: /Prici.*\$810\.000/ })
			).toBeInTheDocument()
		);
		expect(
			screen.getByRole("link", { name: "Volver a diciembre 2026" })
		).toHaveAttribute("href", "/months/2026/12");

		await user.click(screen.getByRole("link", { name: /Prici/ }));
		await untilVisible(() =>
			expect(
				screen.getByRole("heading", { level: 1, name: "Prici" })
			).toBeInTheDocument()
		);

		expect(screen.getByText("Total del mes")).toBeInTheDocument();
		expect(screen.getByText("$810.000")).toBeInTheDocument();
		expect(group("Me debe").getByText("Subtotal")).toBeInTheDocument();
		expect(group("Compartido").getByText("Arriendo")).toBeInTheDocument();
		expect(group("Me debe").getByText("$245.000")).toBeInTheDocument();
		expect(group("Me debe").getByText("cuota 3 de 8")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Contactos de diciembre 2026" })
		).toHaveAttribute("href", LIST_PATH);
	});

	it("adds, edits and deletes an adjustment and refreshes the total", async () => {
		const user = await open(SUMMARY_PATH);
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Agregar ajuste" })
			).toBeInTheDocument()
		);

		await user.click(
			screen.getByRole("button", { name: "Agregar ajuste" })
		);
		let dialog = within(
			await screen.findByRole("dialog", { name: "Nuevo ajuste" })
		);
		await user.type(dialog.getByLabelText("Monto"), "10000");
		await user.click(dialog.getByRole("radio", { name: "Resta (−)" }));
		await user.type(dialog.getByLabelText("Descripción"), "Abono");
		await user.click(dialog.getByRole("button", { name: "Agregar" }));
		await untilVisible(() =>
			expect(screen.getByText("$800.000")).toBeInTheDocument()
		);

		await user.click(
			screen.getByRole("button", {
				name: "Editar ajuste Abono, −$10.000"
			})
		);
		dialog = within(
			await screen.findByRole("dialog", { name: "Editar ajuste" })
		);
		await user.click(dialog.getByRole("radio", { name: "Suma (+)" }));
		await user.click(
			dialog.getByRole("button", { name: "Guardar cambios" })
		);
		await untilVisible(() =>
			expect(screen.getByText("$820.000")).toBeInTheDocument()
		);

		await user.click(
			screen.getByRole("button", {
				name: "Editar ajuste Abono, +$10.000"
			})
		);
		dialog = within(
			await screen.findByRole("dialog", { name: "Editar ajuste" })
		);
		await user.click(dialog.getByRole("button", { name: "Eliminar" }));
		await user.click(
			await dialog.findByRole("button", { name: "Sí, eliminar ajuste" })
		);
		await untilVisible(() =>
			expect(screen.getByText("$810.000")).toBeInTheDocument()
		);

		expect(sentBodies).toEqual([
			{ contactId: PRICI_ID, description: "Abono", amount: -10000 },
			{ amount: 10000 }
		]);
		expect(deletedIds).toEqual(["a-new"]);
	});

	it("marks a deactivated contact and does not offer new adjustments", async () => {
		stored = summaryFixture({
			contact: {
				id: PRICI_ID,
				name: "Prici",
				email: "prici@example.com",
				deletedAt: "2026-12-10T12:00:00.000Z"
			}
		});
		await open(SUMMARY_PATH);

		await untilVisible(() =>
			expect(screen.getByText("Desactivado")).toBeInTheDocument()
		);
		expect(
			screen.queryByRole("button", { name: "Agregar ajuste" })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: /Editar ajuste Remanente/ })
		).toBeInTheDocument();
	});

	it("shows the adjustments of a closed month without offering to change them", async () => {
		stored = summaryFixture({ closedAt: "2027-01-02T12:00:00.000Z" });
		await open(SUMMARY_PATH);

		await untilVisible(() =>
			expect(screen.getByText(/^Remanente/)).toBeInTheDocument()
		);
		expect(screen.getByText(/El mes está cerrado/)).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /ajuste/ })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Compartir resumen" })
		).toBeInTheDocument();
	});

	function stubSharing(share: () => Promise<void>) {
		const shareMock = vi.fn(share);
		vi.stubGlobal(
			"navigator",
			Object.assign(Object.create(navigator), {
				share: shareMock,
				canShare: () => true
			})
		);
		return shareMock;
	}

	async function openSummary() {
		const user = await open(SUMMARY_PATH);
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Compartir resumen" })
			).toBeInTheDocument()
		);
		return user;
	}

	it("offers to share only once the summary has loaded", async () => {
		await open(SUMMARY_PATH);
		expect(
			screen.queryByRole("button", { name: "Compartir resumen" })
		).not.toBeInTheDocument();

		serverDown = true;
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Reintentar" })
			).toBeInTheDocument()
		);
		expect(
			screen.queryByRole("button", { name: "Compartir resumen" })
		).not.toBeInTheDocument();
	});

	it("shares the summary of a deactivated contact once per tap", async () => {
		stored = summaryFixture({
			contact: {
				id: PRICI_ID,
				name: "Prici",
				email: "prici@example.com",
				deletedAt: "2026-12-10T12:00:00.000Z"
			}
		});
		const user = await openSummary();
		let closeMenu: () => void = () => undefined;
		const share = stubSharing(
			() => new Promise<void>(resolve => (closeMenu = resolve))
		);
		const button = screen.getByRole("button", {
			name: "Compartir resumen"
		});

		await user.dblClick(button);

		await waitFor(() =>
			expect(share).toHaveBeenCalledExactlyOnceWith({
				files: [
					expect.objectContaining({
						name: "resumen-diciembre-2026.png",
						type: "image/png"
					})
				]
			})
		);
		expect(writtenTexts).toEqual(
			expect.arrayContaining([
				"Prici",
				"Lo que me pagas a mí",
				"$810.000"
			])
		);
		expect(button).toHaveAttribute("aria-busy", "true");

		closeMenu();
		await waitFor(() => expect(button).not.toHaveAttribute("aria-busy"));
		await user.click(button);
		await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
		closeMenu();
	});

	it("downloads the image and says so when the browser cannot share", async () => {
		const user = await openSummary();
		vi.stubGlobal(
			"URL",
			Object.assign(Object.create(URL), {
				createObjectURL: () => "blob:summary",
				revokeObjectURL: vi.fn()
			})
		);
		const click = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(() => undefined);

		await user.click(
			screen.getByRole("button", { name: "Compartir resumen" })
		);

		expect(
			await screen.findByText(/Descargamos la imagen/)
		).toBeInTheDocument();
		expect(click).toHaveBeenCalledOnce();
	});

	it("says nothing when the share menu is closed without sharing", async () => {
		const user = await openSummary();
		stubSharing(() =>
			Promise.reject(new DOMException("closed", "AbortError"))
		);
		const button = screen.getByRole("button", {
			name: "Compartir resumen"
		});

		await user.click(button);
		await waitFor(() => expect(button).not.toHaveAttribute("aria-busy"));
		await new Promise(resolve => setTimeout(resolve, 50));

		expect(
			screen.queryByText(/No se pudo compartir|Descargamos/)
		).not.toBeInTheDocument();
	});

	it("warns when sharing fails", async () => {
		const user = await openSummary();
		stubSharing(() =>
			Promise.reject(new DOMException("denied", "NotAllowedError"))
		);

		await user.click(
			screen.getByRole("button", { name: "Compartir resumen" })
		);

		expect(
			await screen.findByText(/No se pudo compartir el resumen/)
		).toBeInTheDocument();
	});

	it("emails the summary after confirming the address", async () => {
		const user = await openSummary();

		await user.click(
			screen.getByRole("button", { name: "Enviar por correo el resumen" })
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Enviar resumen a Prici"
		});
		expect(dialog).toHaveAccessibleDescription(/prici@example\.com/);
		expect(emailsSent).toBe(0);
		expect(screen.queryByText(/^Enviado el/)).not.toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar" })
		);

		await untilVisible(() =>
			expect(
				screen.getByText("Enviamos el resumen a prici@example.com.")
			).toBeInTheDocument()
		);
		expect(emailsSent).toBe(1);
		await untilVisible(() =>
			expect(
				screen.getByText(/^Enviado el .* a prici@example\.com$/)
			).toBeInTheDocument()
		);
	});

	it("tells that the summary changed after it was sent, until it is sent again", async () => {
		stored = summaryFixture({
			lastEmail: lastEmailFixture({ hasChanged: true })
		});
		const user = await openSummary();
		expect(
			screen.getByText("El resumen cambió desde entonces")
		).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Enviar por correo el resumen" })
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Enviar resumen a Prici"
		});
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar" })
		);

		await untilVisible(() =>
			expect(
				screen.queryByText("El resumen cambió desde entonces")
			).not.toBeInTheDocument()
		);
		expect(screen.getByText(/^Enviado el/)).toBeInTheDocument();
	});

	it("explains why it cannot email a contact without an address", async () => {
		const { contact } = summaryFixture();
		stored = summaryFixture({ contact: { ...contact, email: null } });
		const user = await openSummary();
		const button = screen.getByRole("button", {
			name: "Enviar por correo el resumen"
		});
		expect(button).toHaveAttribute("aria-disabled", "true");

		await user.hover(button);
		expect(await screen.findByRole("tooltip")).toHaveTextContent(
			"Prici no tiene un correo asignado."
		);

		await user.click(button);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("explains the empty groups of a contact without movements", async () => {
		stored = summaryFixture({
			shared: { lines: [], subtotal: 0 },
			owed: { lines: [], subtotal: 0 },
			adjustments: { lines: [], subtotal: 0 },
			total: 0
		});
		await open(SUMMARY_PATH);

		await untilVisible(() =>
			expect(
				screen.getByText(
					"No hay gastos ni entradas compartidos este mes."
				)
			).toBeInTheDocument()
		);
		expect(
			screen.getByText("No me debe nada este mes.")
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Agregar ajuste" })
		).toBeInTheDocument();
	});

	it("explains what shows up in a month without contacts", async () => {
		stored = null;
		await open(LIST_PATH);

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "Sin contactos en diciembre 2026"
				})
			).toBeInTheDocument()
		);
		expect(
			screen.getByText(/a los que les asignas asientos o ajustes/)
		).toBeInTheDocument();
	});

	it("sends to the month when it does not exist yet", async () => {
		monthExists = false;
		await open(LIST_PATH);

		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: "Ir a diciembre 2026" })
			).toHaveAttribute("href", "/months/2026/12")
		);
	});

	it("sends to the contacts of the month when the contact does not exist", async () => {
		stored = null;
		await open(SUMMARY_PATH);

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", { name: "Este contacto no existe" })
			).toBeInTheDocument()
		);
		expect(
			screen.getByRole("link", {
				name: "Ver los contactos de diciembre 2026"
			})
		).toHaveAttribute("href", LIST_PATH);
	});

	it("offers a retry when the server fails", async () => {
		serverDown = true;
		const user = await open(SUMMARY_PATH);
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Reintentar" })
			).toBeInTheDocument()
		);

		serverDown = false;
		await user.click(screen.getByRole("button", { name: "Reintentar" }));
		await untilVisible(() =>
			expect(screen.getByText("$810.000")).toBeInTheDocument()
		);
	});

	it("explains a negative line as the contact's part of an income", async () => {
		stored = summaryFixture({
			shared: {
				lines: [
					lineFixture(),
					lineFixture({
						transactionId: "t-freelance",
						sectionName: "Trabajo",
						sectionType: "income",
						description: "Freelance",
						amount: -160000
					})
				],
				subtotal: 315000
			},
			total: 650000
		});
		await open(SUMMARY_PATH);

		await untilVisible(() =>
			expect(group("Compartido").getByText("Freelance")).toBeVisible()
		);
		const shared = group("Compartido");
		expect(shared.getByText("−$160.000")).toBeInTheDocument();
		expect(
			shared.getAllByText("su parte de una entrada que recibí")
		).toHaveLength(1);
		expect(shared.getByText("$315.000")).toBeInTheDocument();
	});
});
