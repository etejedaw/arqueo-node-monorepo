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
import { type ContactSummary, type SummaryHistory } from "../../core/models";
import { UiToastContainer } from "../../shared/ui";
import { ContactSummaryPage } from "./contact-summary-page/contact-summary-page";
import { MonthContactsPage } from "./month-contacts-page/month-contacts-page";
import { restoreCanvas, stubCanvas } from "./testing/canvas-double";
import {
	historyFixture,
	lastEmailFixture,
	lineFixture,
	paidHistoryFixture,
	PRICI_ID,
	summaryFixture,
	versionFixture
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
const SUMMARY_URL = `${MONTH_URL}/contacts/${PRICI_ID}/summary`;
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
	let history: SummaryHistory;
	let historyDown: boolean;
	let savedRevisions: string[];
	let paidRevisions: string[];
	let undonePayments: string[];
	let conflict: string | null;

	beforeEach(() => {
		stored = summaryFixture();
		monthExists = true;
		serverDown = false;
		sentBodies = [];
		deletedIds = [];
		emailsSent = 0;
		history = historyFixture();
		historyDown = false;
		savedRevisions = [];
		paidRevisions = [];
		undonePayments = [];
		conflict = null;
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
				stored
					? [
							{
								contact: stored.contact,
								total: stored.total,
								payment: stored.payment
							}
						]
					: []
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
		if (method === "GET" && url === `${SUMMARY_URL}/history`) {
			return historyDown
				? failure(req, 500, "INTERNAL_ERROR")
				: req.flush(structuredClone(history));
		}
		if (method === "GET" && url === `${SUMMARY_URL}/versions/1`) {
			return req.flush(versionFixture());
		}
		if (method === "POST" && url === `${SUMMARY_URL}/versions`) {
			savedRevisions.push(body.revision);
			return conflict
				? failure(req, 409, conflict)
				: req.flush({
						number: 1,
						total: 810000,
						revision: "rev-current"
					});
		}
		if (method === "POST" && url === `${SUMMARY_URL}/payments`) {
			paidRevisions.push(body.revision);
			if (conflict) {
				return failure(req, 409, conflict);
			}
			history = paidHistoryFixture();
			if (stored) {
				stored.payment = { status: "paid", paid: 810000, pending: 0 };
			}
			return req.flush(history.payments[0]);
		}
		if (method === "DELETE" && url.startsWith(`${SUMMARY_URL}/payments/`)) {
			undonePayments.push(url.split("/payments/")[1]);
			if (conflict) {
				return failure(req, 409, conflict);
			}
			history.payments = [];
			if (stored) {
				stored.payment = {
					status: "unpaid",
					paid: 0,
					pending: stored.total
				};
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

		expect(savedRevisions).toEqual([]);
		closeMenu();
		await waitFor(() => expect(button).not.toHaveAttribute("aria-busy"));
		await untilVisible(() =>
			expect(savedRevisions).toEqual(["rev-current"])
		);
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
		await untilVisible(() =>
			expect(savedRevisions).toEqual(["rev-current"])
		);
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

		answerPending();
		expect(savedRevisions).toEqual([]);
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

	function payButton() {
		return screen.getByRole("button", { name: "Marcar como pagado" });
	}

	async function openPayDialog(user: ReturnType<typeof userEvent.setup>) {
		await untilVisible(() =>
			expect(payButton()).not.toHaveAttribute("aria-disabled")
		);
		await user.click(payButton());
		return within(
			await screen.findByRole("dialog", { name: "Marcar como pagado" })
		);
	}

	it("keeps a shared summary as successful when it could not be saved", async () => {
		const user = await openSummary();
		stubSharing(() => Promise.resolve());
		conflict = "SUMMARY_CHANGED";

		await user.click(
			screen.getByRole("button", { name: "Compartir resumen" })
		);

		await untilVisible(() =>
			expect(
				screen.getByText(/no quedó guardada en el historial/)
			).toBeInTheDocument()
		);
		expect(
			screen.queryByText(/No se pudo compartir/)
		).not.toBeInTheDocument();
	});

	it.each([
		["a closed month", { closedAt: "2027-01-02T12:00:00.000Z" }],
		[
			"a deactivated contact without email",
			{
				contact: {
					id: PRICI_ID,
					name: "Prici",
					email: null,
					deletedAt: "2026-12-10T12:00:00.000Z"
				}
			}
		]
	])("marks the current summary as paid in %s", async (_, extra) => {
		stored = summaryFixture(extra);
		const user = await openSummary();
		expect(screen.queryByText(/Pagó|^Pagado$/)).not.toBeInTheDocument();
		expect(
			screen.queryByRole("region", { name: "Historial" })
		).not.toBeInTheDocument();

		const dialog = await openPayDialog(user);
		expect(dialog.getByText("$810.000")).toBeInTheDocument();
		expect(dialog.queryByRole("radio")).not.toBeInTheDocument();
		await user.click(
			dialog.getByRole("button", { name: "Marcar como pagado" })
		);

		await untilVisible(() =>
			expect(screen.getByText("Pagado")).toBeInTheDocument()
		);
		expect(paidRevisions).toEqual(["rev-current"]);
		expect(
			screen.queryByRole("button", { name: "Marcar como pagado" })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("region", { name: "Historial" })
		).toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("heading", { level: 1, name: "Prici" })
			).toHaveFocus()
		);
	});

	it.each([
		["Versión 1", "rev-1"],
		["Resumen actual", "rev-current"]
	])("pays %s when the summary changed since", async (name, revision) => {
		history = historyFixture({
			versions: [paidHistoryFixture().versions[1]],
			emails: [paidHistoryFixture().emails[0]]
		});
		stored = summaryFixture({
			lastEmail: lastEmailFixture({
				hasChanged: true,
				version: { number: 1, total: 800000, revision: "rev-1" }
			})
		});
		const user = await openSummary();
		const dialog = await openPayDialog(user);

		await user.click(dialog.getByRole("radio", { name: new RegExp(name) }));
		await user.click(
			dialog.getByRole("button", { name: "Marcar como pagado" })
		);

		await untilVisible(() => expect(paidRevisions).toEqual([revision]));
	});

	it("pays a version that was only shared once the summary changed", async () => {
		const shared = paidHistoryFixture().versions[0];
		history = historyFixture({ versions: [shared] });
		const user = await openSummary();
		const dialog = await openPayDialog(user);

		expect(
			dialog.getByRole("radio", { name: /^Versión 2 Guardada el/ })
		).toBeChecked();
		await user.click(
			dialog.getByRole("button", { name: "Marcar como pagado" })
		);

		await untilVisible(() => expect(paidRevisions).toEqual(["rev-2"]));
	});

	it("waits for the history before offering what to pay", async () => {
		const user = await open(SUMMARY_PATH);
		answer(httpTesting.expectOne(SUMMARY_URL));
		await waitFor(() =>
			expect(payButton()).toHaveAttribute("aria-disabled", "true")
		);

		await user.click(payButton());
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

		await openPayDialog(user);
	});

	it("shows what is missing and offers only the current summary once the sent one is paid", async () => {
		stored = summaryFixture({
			payment: { status: "underpaid", paid: 800000, pending: 10000 },
			lastEmail: lastEmailFixture({
				hasChanged: true,
				version: { number: 1, total: 800000, revision: "rev-1" }
			})
		});
		history = paidHistoryFixture();
		history.versions = history.versions.slice(1);
		const user = await openSummary();
		await untilVisible(() =>
			expect(
				screen.getByText("Pagó $800.000 (versión 1), faltan $10.000")
			).toBeInTheDocument()
		);

		const dialog = await openPayDialog(user);
		expect(dialog.queryByRole("radio")).not.toBeInTheDocument();
		expect(dialog.getByText("Resumen actual")).toBeInTheDocument();
		expect(
			dialog.getByText(/Se registrará la diferencia:\s+\$10\.000\./)
		).toBeInTheDocument();
	});

	it.each(["SUMMARY_CHANGED", "SUMMARY_ALREADY_PAID"])(
		"closes the payment and shows the new summary after %s",
		async code => {
			const user = await openSummary();
			const dialog = await openPayDialog(user);
			conflict = code;
			stored = summaryFixture({ total: 820000 });
			history = paidHistoryFixture();

			await user.click(
				dialog.getByRole("button", { name: "Marcar como pagado" })
			);

			await untilVisible(() =>
				expect(screen.getByText("$820.000")).toBeInTheDocument()
			);
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
			expect(
				screen.getByRole("region", { name: "Historial" })
			).toBeInTheDocument();
		}
	);

	async function openPaidSummary() {
		stored = summaryFixture({
			payment: { status: "paid", paid: 810000, pending: 0 }
		});
		history = paidHistoryFixture();
		const user = await openSummary();
		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Deshacer pago" })
			).toBeInTheDocument()
		);
		return user;
	}

	it("undoes the last payment after confirming it", async () => {
		const user = await openPaidSummary();

		await user.click(screen.getByRole("button", { name: "Deshacer pago" }));
		const dialog = await screen.findByRole("dialog", {
			name: "¿Deshacer este pago?"
		});
		expect(dialog).toHaveAccessibleDescription(/\$800\.000.*versión 1/);
		expect(undonePayments).toEqual([]);
		await user.click(
			within(dialog).getByRole("button", { name: "Sí, deshacer pago" })
		);

		await untilVisible(() => expect(payButton()).toBeInTheDocument());
		expect(undonePayments).toEqual(["p-1"]);
		expect(screen.queryByText("Pagado")).not.toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("heading", { name: "Historial" })
			).toHaveFocus()
		);
	});

	it("opens what a version said when it was saved", async () => {
		const user = await openPaidSummary();

		await user.click(
			screen.getAllByRole("button", { name: "Ver versión 1" })[0]
		);
		const dialog = within(
			await screen.findByRole("dialog", { name: "Versión 1" })
		);
		await untilVisible(() =>
			expect(dialog.getByText("Arriendo guardado")).toBeInTheDocument()
		);
		expect(dialog.getByText("$500.000")).toBeInTheDocument();
	});

	it("keeps the summary when the history fails, and loads it on retry", async () => {
		historyDown = true;
		const user = await openSummary();
		await untilVisible(() =>
			expect(
				screen.getByText("No pudimos cargar el historial.")
			).toBeInTheDocument()
		);
		expect(screen.getByText("$810.000")).toBeInTheDocument();
		expect(payButton()).toBeInTheDocument();

		historyDown = false;
		history = paidHistoryFixture();
		await user.click(
			screen.getByRole("button", {
				name: "Reintentar la carga del historial"
			})
		);
		await untilVisible(() =>
			expect(
				screen.getByRole("region", { name: "Historial" })
			).toBeInTheDocument()
		);
	});

	it.each([
		["Pagado", { status: "paid" as const, paid: 810000, pending: 0 }],
		[
			"Faltan $10.000",
			{ status: "underpaid" as const, paid: 800000, pending: 10000 }
		],
		[
			"$5.000 a favor",
			{ status: "overpaid" as const, paid: 815000, pending: -5000 }
		]
	])("says %s in the contacts of the month", async (text, payment) => {
		stored = summaryFixture({ payment });
		await open(LIST_PATH);

		await untilVisible(() =>
			expect(
				within(screen.getByRole("link", { name: /Prici/ })).getByText(
					text
				)
			).toBeInTheDocument()
		);
	});

	it("says nothing about payments in the contacts without any", async () => {
		await open(LIST_PATH);

		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: /Prici/ })
			).toBeInTheDocument()
		);
		expect(
			screen.queryByText(/Pagado|Faltan|a favor/)
		).not.toBeInTheDocument();
	});
});
