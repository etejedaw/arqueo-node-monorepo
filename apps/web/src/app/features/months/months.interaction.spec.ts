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
import { Router, RouterOutlet } from "@angular/router";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent, { type UserEvent } from "@testing-library/user-event";

import { provideAppLocale } from "../../core/locale/app-locale";
import {
	type Contact,
	type MonthRef,
	type MonthSummary,
	type Period,
	type Section,
	type ShareType,
	type Transaction,
	type TransactionItem
} from "../../core/models";
import { UiToastContainer } from "../../shared/ui";
import { pickCalendarDate } from "../../shared/ui/date-picker/ui-date-picker.testing";
import { MonthPage } from "./month-page/month-page";
import { isMonthPath, monthTitle } from "./month-route";
import { contactFixture } from "./testing/month-fixtures";

@Component({
	selector: "app-months-host",
	imports: [RouterOutlet, UiToastContainer],
	template: `<router-outlet /><ui-toast-container />`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class MonthsHost {}

type StoredRow = Omit<Transaction, "myShare" | "items"> & {
	items: Omit<TransactionItem, "myShare">[];
};

interface StoredMonth {
	period: Period;
	sections: Section[];
	rows: StoredRow[];
}

const BASE = "/api/v1";

function key({ year, month }: MonthRef) {
	return `${year}-${month}`;
}

function section(
	id: string,
	name: string,
	type: Section["type"],
	extra: Partial<Section> = {}
): Section {
	return {
		id,
		code: name.toLowerCase(),
		name,
		description: null,
		type,
		sortOrder: 0,
		countsInTotal: true,
		recurringByDefault: false,
		autoPaid: false,
		shareValue: 100,
		defaultContactId: null,
		notifyContact: false,
		...extra
	};
}

function row(
	id: string,
	sectionId: string,
	description: string,
	amount: number,
	extra: Partial<StoredRow> = {}
): StoredRow {
	return {
		id,
		sectionId,
		description,
		amount,
		shareType: null,
		shareValue: null,
		paid: false,
		paidAt: null,
		sortOrder: 0,
		date: null,
		notes: null,
		series: null,
		installment: null,
		contactId: null,
		splitContactId: null,
		debtor: null,
		items: [],
		...extra
	};
}

function roundAwayFromZero(value: number) {
	return Math.sign(value) * Math.round(Math.abs(value));
}

function roundOneDecimal(value: number) {
	return (Math.sign(value) * Math.round(Math.abs(value) * 10)) / 10;
}

function shareOf(amount: number, type: ShareType, value: number) {
	if (type === "fixed") {
		return Math.sign(amount) * Math.min(Math.abs(value), Math.abs(amount));
	}
	return roundAwayFromZero((amount * value) / 100);
}

function served(stored: StoredRow, sections: Section[]): Transaction {
	const owner = sections.find(
		candidate => candidate.id === stored.sectionId
	)!;
	const items = stored.items.map(item => ({
		...item,
		myShare:
			item.shareType && item.shareValue !== null
				? shareOf(item.amount, item.shareType, item.shareValue)
				: item.amount
	}));
	const myShare = items.length
		? items.reduce((sum, item) => sum + item.myShare, 0)
		: shareOf(
				stored.amount,
				stored.shareType ?? "percent",
				stored.shareValue ??
					(owner.type === "income" ? 100 : owner.shareValue)
			);
	return { ...stored, items, myShare };
}

function summarize(month: StoredMonth): MonthSummary {
	const rows = month.rows.map(stored => served(stored, month.sections));
	const bySection = month.sections.map(owner => {
		const own = rows.filter(candidate => candidate.sectionId === owner.id);
		return {
			id: owner.id,
			code: owner.code,
			name: owner.name,
			type: owner.type,
			countsInTotal: owner.countsInTotal,
			total: own.reduce((sum, candidate) => sum + candidate.amount, 0),
			myShare: own.reduce((sum, candidate) => sum + candidate.myShare, 0),
			rowCount: own.length,
			paidCount: own.filter(candidate => candidate.paid).length,
			percentOfIncome: null as number | null
		};
	});
	const sumOf = (type: Section["type"]) =>
		bySection
			.filter(owner => owner.type === type && owner.countsInTotal)
			.reduce((sum, owner) => sum + owner.myShare, 0);
	const income = sumOf("income");
	const expenses = sumOf("expense");
	const balance = income - expenses;
	const percent = (value: number) =>
		income > 0 ? roundOneDecimal((value * 100) / income) : null;
	const pendingExpenses = rows
		.filter(candidate => {
			const owner = month.sections.find(
				item => item.id === candidate.sectionId
			)!;
			return (
				!candidate.paid &&
				!owner.autoPaid &&
				owner.type === "expense" &&
				owner.countsInTotal
			);
		})
		.reduce((sum, candidate) => sum + candidate.myShare, 0);
	return {
		sections: bySection.map(owner => ({
			...owner,
			percentOfIncome: percent(owner.myShare)
		})),
		income,
		expenses,
		balance,
		pendingExpenses,
		balancePercentOfIncome: percent(balance)
	};
}

describe("Months interaction", () => {
	let httpTesting: HttpTestingController;
	let months: Map<string, StoredMonth>;
	let codes: { code: string; name: string }[];
	let contacts: Contact[];
	let nextId: number;
	let paidBodies: unknown[];
	let paidSections: { id: string | undefined; body: unknown }[];
	let createdRows: { body: unknown; scope: string | null }[];
	let updatedRows: { body: unknown; scope: string | null }[];
	let createdItems: unknown[];
	let createdSections: unknown[];
	let deletedSections: string[];
	let savedOrders: string[][];
	let savedRowOrders: { id: string | undefined; ids: string[] }[];
	let createdPeriods: unknown[];
	let deletedPeriods: string[];

	function newId(prefix: string) {
		nextId++;
		return `${prefix}-${nextId}`;
	}

	function failure(
		req: TestRequest,
		status: number,
		code: string,
		message: string
	) {
		req.flush(
			{ statusCode: status, code, message },
			{ status, statusText: code }
		);
	}

	function sortedPeriods() {
		return [...months.values()]
			.map(month => month.period)
			.sort((a, b) => a.year - b.year || a.month - b.month);
	}

	function answer(req: TestRequest) {
		const { method, url, body } = req.request;
		const scope = req.request.params.get("scope");
		if (method === "GET" && url === `${BASE}/periods`) {
			return req.flush(sortedPeriods());
		}
		if (method === "POST" && url === `${BASE}/periods`) {
			createdPeriods.push(body);
			const ref = body as MonthRef;
			const previous = sortedPeriods()
				.filter(
					period =>
						period.year < ref.year ||
						(period.year === ref.year && period.month < ref.month)
				)
				.at(-1);
			const source = previous ? months.get(key(previous)) : undefined;
			const created: StoredMonth = {
				period: { id: newId("p"), ...ref, closedAt: null },
				sections: (source?.sections ?? []).map(owner => ({
					...owner,
					id: newId("s")
				})),
				rows: []
			};
			months.set(key(ref), created);
			return req.flush(created.period, {
				status: 201,
				statusText: "Created"
			});
		}
		if (method === "GET" && url === `${BASE}/sections/codes`) {
			return req.flush(codes);
		}
		if (method === "GET" && url === `${BASE}/contacts`) {
			return req.flush(contacts);
		}
		const match = url.match(
			/^\/api\/v1\/periods\/(\d+)\/(\d+)(?:\/(summary|sections|transactions|close|reopen))?(?:\/([^/]+))?(?:\/(?:items|transactions))?(?:\/([^/]+))?$/
		);
		if (!match) {
			throw new Error(`Unexpected request: ${method} ${url}`);
		}
		const [, year, monthNumber, resource, id, itemId] = match;
		const month = months.get(`${Number(year)}-${Number(monthNumber)}`);
		if (!month) {
			return failure(
				req,
				404,
				"PERIOD_NOT_FOUND",
				"The month does not exist"
			);
		}
		if (!resource && method === "DELETE") {
			deletedPeriods.push(key(month.period));
			months.delete(key(month.period));
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		if (resource === "close" || resource === "reopen") {
			month.period = {
				...month.period,
				closedAt:
					resource === "close" ? "2026-12-08T13:00:00.000Z" : null
			};
			return req.flush(month.period);
		}
		if (resource === "summary") {
			return req.flush(summarize(month));
		}
		if (resource === "sections") {
			if (method === "PATCH" && url.endsWith(`/${id}/transactions`)) {
				paidSections.push({ id, body });
				month.rows
					.filter(({ sectionId }) => sectionId === id)
					.forEach(stored => (stored.paid = true));
				return req.flush(null, {
					status: 204,
					statusText: "No Content"
				});
			}
			if (method === "PUT" && url.endsWith(`/${id}/transactions/order`)) {
				const ids = body.transactionIds as string[];
				savedRowOrders.push({ id, ids });
				month.rows = [
					...month.rows.filter(({ sectionId }) => sectionId !== id),
					...ids.map(rowId =>
						month.rows.find(({ id }) => id === rowId)!
					)
				];
				return req.flush(null, {
					status: 204,
					statusText: "No Content"
				});
			}
			return answerSections(req, month, id);
		}
		if (resource === "transactions") {
			if (url.includes("/items")) {
				return answerItems(req, month, id, itemId);
			}
			return answerTransactions(req, month, id, scope);
		}
		throw new Error(`Unexpected request: ${method} ${url}`);
	}

	function answerSections(req: TestRequest, month: StoredMonth, id?: string) {
		const { method, body } = req.request;
		if (method === "GET") {
			return req.flush(month.sections);
		}
		if (method === "POST") {
			createdSections.push(body);
			const created = section(newId("s"), body.name, body.type, {
				...body,
				code: body.code ?? body.name.toLowerCase()
			});
			delete (created as Partial<{ connect: boolean }>).connect;
			month.sections.push(created);
			return req.flush(created, { status: 201, statusText: "Created" });
		}
		if (method === "PUT" && id === "order") {
			savedOrders.push(body.sectionIds);
			month.sections = (body.sectionIds as string[]).map(
				(sectionId, sortOrder) => ({
					...month.sections.find(({ id }) => id === sectionId)!,
					sortOrder
				})
			);
			return req.flush(month.sections);
		}
		const target = month.sections.find(candidate => candidate.id === id);
		if (!target) {
			return failure(
				req,
				404,
				"SECTION_NOT_FOUND",
				"The section does not exist"
			);
		}
		if (method === "PATCH") {
			Object.assign(target, body);
			return req.flush(target);
		}
		if (method === "DELETE") {
			const withRows =
				req.request.params.get("withTransactions") === "true";
			if (
				!withRows &&
				month.rows.some(candidate => candidate.sectionId === id)
			) {
				return failure(
					req,
					409,
					"SECTION_NOT_EMPTY",
					"The section has rows"
				);
			}
			deletedSections.push(target.name);
			month.rows = month.rows.filter(
				candidate => candidate.sectionId !== id
			);
			month.sections = month.sections.filter(
				candidate => candidate.id !== id
			);
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		throw new Error(`Unexpected section request: ${method}`);
	}

	function propagationFor(month: StoredMonth, stored: StoredRow) {
		const owner = month.sections.find(
			item => item.id === stored.sectionId
		)!;
		const later = sortedPeriods().filter(
			period =>
				period.year > month.period.year ||
				(period.year === month.period.year &&
					period.month > month.period.month)
		);
		const hasSection = (period: Period) =>
			months
				.get(key(period))!
				.sections.some(candidate => candidate.code === owner.code);
		const strip = ({ year, month: number }: Period) => ({
			year,
			month: number
		});
		return {
			applied: later
				.filter(period => !period.closedAt && hasSection(period))
				.map(strip),
			skipped: later
				.filter(period => !period.closedAt && !hasSection(period))
				.map(strip),
			closed: later.filter(({ closedAt }) => closedAt).map(strip)
		};
	}

	function answerTransactions(
		req: TestRequest,
		month: StoredMonth,
		id: string | undefined,
		scope: string | null
	) {
		const { method, body } = req.request;
		if (method === "GET") {
			return req.flush(
				month.rows.map(stored => served(stored, month.sections))
			);
		}
		if (method === "POST") {
			createdRows.push({ body, scope });
			const owner = month.sections.find(
				candidate => candidate.id === body.sectionId
			)!;
			const recurring = body.recurring ?? owner.recurringByDefault;
			const created = row(
				newId("t"),
				body.sectionId,
				body.description,
				body.amount,
				{
					shareType: body.shareType ?? null,
					shareValue: body.shareValue ?? null,
					notes: body.notes ?? null,
					series: body.installment
						? {
								id: newId("series"),
								kind: "installment",
								endedAt: null
							}
						: recurring
							? {
									id: newId("series"),
									kind: "recurring",
									endedAt: null
								}
							: null,
					installment: body.installment ?? null,
					contactId: body.contactId ?? null,
					splitContactId: body.splitContactId ?? null,
					debtor: body.debtor ?? null
				}
			);
			month.rows.push(created);
			return req.flush(
				{ ...served(created, month.sections), propagation: null },
				{ status: 201, statusText: "Created" }
			);
		}
		const target = month.rows.find(candidate => candidate.id === id);
		if (!target) {
			return failure(req, 404, "TRANSACTION_NOT_FOUND", "Not found");
		}
		if (method === "PATCH") {
			if ("paid" in body && Object.keys(body).length === 1) {
				paidBodies.push(body);
			} else {
				updatedRows.push({ body, scope });
			}
			Object.assign(target, body);
			const propagation =
				scope === "following" && target.series
					? propagationFor(month, target)
					: null;
			return req.flush({
				...served(target, month.sections),
				propagation
			});
		}
		if (method === "DELETE") {
			month.rows = month.rows.filter(candidate => candidate.id !== id);
			return req.flush({
				propagation:
					scope === "following" ? propagationFor(month, target) : null
			});
		}
		throw new Error(`Unexpected transaction request: ${method}`);
	}

	function answerItems(
		req: TestRequest,
		month: StoredMonth,
		id: string | undefined,
		itemId: string | undefined
	) {
		const { method, body } = req.request;
		const target = month.rows.find(candidate => candidate.id === id);
		if (!target) {
			return failure(req, 404, "TRANSACTION_NOT_FOUND", "Not found");
		}
		if (method === "POST") {
			if (target.amount !== 0 && target.items.length === 0) {
				return failure(
					req,
					409,
					"TRANSACTION_HAS_OWN_AMOUNT",
					"Has an amount"
				);
			}
			createdItems.push(body);
			target.items.push({
				id: newId("i"),
				description: body.description,
				amount: body.amount,
				date: body.date,
				shareType: body.shareType ?? null,
				shareValue: body.shareValue ?? null
			});
		} else if (method === "DELETE") {
			target.items = target.items.filter(item => item.id !== itemId);
		} else {
			throw new Error(`Unexpected item request: ${method}`);
		}
		target.amount = target.items.reduce(
			(sum, item) => sum + item.amount,
			0
		);
		if (method === "DELETE") {
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		return req.flush(served(target, month.sections), {
			status: 201,
			statusText: "Created"
		});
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
			answerPending();
			assertion();
		});
	}

	async function renderMonths(initialRoute = "/months/2026/12") {
		const { fixture } = await render(MonthsHost, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				provideAppLocale()
			],
			routes: [
				{
					path: "months/:year/:month",
					canMatch: [isMonthPath],
					title: monthTitle,
					component: MonthPage
				}
			],
			initialRoute
		});
		TestBed.inject(ApplicationRef).components.push(fixture.componentRef);
		httpTesting = TestBed.inject(HttpTestingController);
		return fixture;
	}

	async function renderDecember() {
		const fixture = await renderMonths();
		await untilVisible(() =>
			expect(
				screen.getByRole("group", { name: "Saldo del mes" })
			).toHaveTextContent("$2.033.490")
		);
		return fixture;
	}

	function card(name: string) {
		return within(
			screen.getByRole("article", { name: new RegExp(`^${name}`) })
		);
	}

	function dialog(name: string | RegExp) {
		return within(screen.getByRole("dialog", { name }));
	}

	async function openEditor(user: UserEvent, rowName: RegExp) {
		await user.click(screen.getByRole("button", { name: rowName }));
		await user.click(
			within(await screen.findByRole("dialog")).getByRole("button", {
				name: "Editar"
			})
		);
		return within(
			await screen.findByRole("dialog", { name: "Editar asiento" })
		);
	}

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
		contacts = [
			contactFixture(),
			contactFixture({ id: "c-juan", name: "Juan" })
		];
		nextId = 0;
		paidBodies = [];
		paidSections = [];
		localStorage.clear();
		createdRows = [];
		updatedRows = [];
		createdItems = [];
		createdSections = [];
		deletedSections = [];
		savedOrders = [];
		savedRowOrders = [];
		createdPeriods = [];
		deletedPeriods = [];
		codes = [
			{ code: "trabajo", name: "Trabajo" },
			{ code: "hogar", name: "Hogar" },
			{ code: "personales", name: "Personales" },
			{ code: "mascotas", name: "Mascotas" }
		];
		const december: StoredMonth = {
			period: { id: "p-dec", year: 2026, month: 12, closedAt: null },
			sections: [
				section("s-work", "Trabajo", "income", {
					recurringByDefault: true
				}),
				section("s-home", "Hogar", "expense", {
					sortOrder: 1,
					shareValue: 50,
					recurringByDefault: true
				}),
				section("s-personal", "Personales", "expense", { sortOrder: 2 })
			],
			rows: [
				row("t-salary", "s-work", "Sueldo", 2450000, {
					paid: true,
					series: {
						id: "series-salary",
						kind: "recurring",
						endedAt: null
					}
				}),
				row("t-rent", "s-home", "Arriendo", 650000, {
					paid: true,
					series: {
						id: "series-rent",
						kind: "recurring",
						endedAt: null
					}
				}),
				row("t-internet", "s-home", "Internet", 24990, {
					series: {
						id: "series-internet",
						kind: "recurring",
						endedAt: null
					}
				}),
				row("t-groceries", "s-home", "Supermercado", 98050),
				row("t-gym", "s-personal", "Gimnasio", 29990)
			]
		};
		months = new Map([
			[
				"2026-11",
				{
					period: {
						id: "p-nov",
						year: 2026,
						month: 11,
						closedAt: null
					},
					sections: [],
					rows: []
				}
			],
			["2026-12", december],
			[
				"2027-1",
				{
					period: {
						id: "p-jan",
						year: 2027,
						month: 1,
						closedAt: null
					},
					sections: [section("s-work-jan", "Trabajo", "income")],
					rows: []
				}
			]
		]);
	});

	afterEach(() => {
		answerPending();
		httpTesting.verify();
		localStorage.clear();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it("loads a month with its balance and both pages of the book", async () => {
		await renderDecember();

		const balance = within(
			screen.getByRole("group", { name: "Saldo del mes" })
		);
		expect(balance.getByText("$2.450.000")).toBeInTheDocument();
		expect(balance.getByText("$416.510")).toBeInTheDocument();
		expect(balance.getByText("$91.510")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { level: 1, name: "Diciembre 2026" })
		).toBeInTheDocument();

		const strip = within(screen.getByRole("navigation", { name: "Meses" }));
		expect(
			strip.getByRole("link", { name: "Diciembre 2026" })
		).toHaveAttribute("aria-current", "page");
		expect(
			strip.getByRole("link", { name: "Enero 2027, proyección" })
		).toHaveAttribute("href", "/months/2027/1");
		expect(
			strip.getByRole("button", { name: "Crear febrero 2027" })
		).toBeInTheDocument();

		const home = card("Hogar");
		expect(home.getByText("1 de 3 pagados")).toBeInTheDocument();
		expect(home.getByText(/^15,8%/)).toHaveTextContent(
			"· 15,8% de las entradas"
		);
		expect(home.getByText("Mi parte 50%")).toBeInTheDocument();
		expect(home.getByText("$386.520")).toBeInTheDocument();
		expect(home.getByText("de $773.040")).toBeInTheDocument();
		expect(home.getByText("mía $325.000")).toBeInTheDocument();
		const income = within(screen.getByRole("region", { name: "Entradas" }));
		expect(
			income.getByText("Total entradas").parentElement
		).toHaveTextContent(/^Total entradas \$2\.450\.000$/);
		expect(
			income.queryByRole("checkbox", { name: "Pagado: Sueldo" })
		).not.toBeInTheDocument();
		const expense = within(screen.getByRole("region", { name: "Salidas" }));
		expect(expense.getByText("$416.510")).toBeInTheDocument();
		expect(expense.getByText("$2.033.490")).toBeInTheDocument();
	});

	it("marks an entry as paid once and reloads the summary", async () => {
		const user = userEvent.setup();
		await renderDecember();

		const internet = screen.getByRole("checkbox", {
			name: "Pagado: Internet"
		});
		await user.click(internet);
		await waitFor(() => {
			expect(internet).toHaveAttribute("aria-checked", "true");
			expect(internet).toHaveAttribute("aria-busy", "true");
		});
		await user.click(internet);

		await untilVisible(() =>
			expect(
				card("Hogar").getByText("2 de 3 pagados")
			).toBeInTheDocument()
		);
		expect(paidBodies).toEqual([{ paid: true }]);
		expect(
			screen.getByRole("checkbox", { name: "Pagado: Internet" })
		).toHaveAttribute("aria-checked", "true");
		expect(screen.getByText("$79.015")).toBeInTheDocument();
	});

	it("creates an entry in a section with the repetition the section suggests", async () => {
		const user = userEvent.setup();
		await renderDecember();

		await user.click(
			card("Personales").getByRole("button", {
				name: "Agregar asiento en Personales"
			})
		);
		const editor = dialog("Nuevo asiento");
		expect(
			editor.getByText("En la sección “Personales”")
		).toBeInTheDocument();
		expect(editor.getByRole("radio", { name: "Una vez" })).toHaveAttribute(
			"aria-checked",
			"true"
		);

		await user.click(editor.getByRole("button", { name: "Agregar" }));
		expect(editor.getByText("Escribe el monto.")).toBeInTheDocument();
		expect(editor.getByLabelText("Monto")).toHaveFocus();

		await user.type(editor.getByLabelText("Monto"), "15.000");
		await user.type(editor.getByLabelText("Descripción"), "Peluquería");
		await user.click(editor.getByRole("button", { name: "Agregar" }));

		await untilVisible(() =>
			expect(
				card("Personales").getByRole("button", {
					name: /^Ver Peluquería, \$15\.000(,|$)/
				})
			).toBeInTheDocument()
		);
		expect(createdRows).toEqual([
			{
				body: {
					sectionId: "s-personal",
					description: "Peluquería",
					amount: 15000,
					recurring: false
				},
				scope: "this"
			}
		]);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("edits an entry of a series for this and the following months and warns about the skipped ones", async () => {
		const user = userEvent.setup();
		await renderDecember();

		const editor = await openEditor(user, /^Ver Arriendo, \$650\.000(,|$)/);
		expect(
			editor.getByText(/Este asiento se repite cada mes/)
		).toBeInTheDocument();
		const amount = editor.getByLabelText("Monto");
		await user.clear(amount);
		await user.type(amount, "700000");
		await user.click(
			editor.getByRole("radio", { name: "Este y los siguientes" })
		);
		await user.click(
			editor.getByRole("button", { name: "Guardar cambios" })
		);

		await untilVisible(() =>
			expect(
				screen.getByRole("button", {
					name: /^Ver Arriendo, \$700\.000(,|$)/
				})
			).toBeInTheDocument()
		);
		expect(updatedRows).toEqual([
			{ body: { amount: 700000 }, scope: "following" }
		]);
		expect(
			await screen.findByText(
				"No se aplicó en enero 2027: ese mes no tiene la sección."
			)
		).toBeInTheDocument();
	});

	it("closes the month, leaves it as read only and opens it again", async () => {
		const user = userEvent.setup();
		await renderDecember();
		const chooseMonthAction = async (name: string) => {
			await user.click(
				screen.getByRole("button", {
					name: "Acciones de diciembre 2026"
				})
			);
			await user.click(await screen.findByRole("menuitem", { name }));
		};

		await chooseMonthAction("Cerrar mes");

		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: "Diciembre 2026, cerrado" })
			).toBeInTheDocument()
		);
		expect(
			screen.queryByRole("button", {
				name: /^(Agregar asiento|Nueva sección|Mover|Acciones de Hogar)/
			})
		).not.toBeInTheDocument();
		for (const checkbox of screen.getAllByRole("checkbox")) {
			expect(checkbox).toHaveAttribute("aria-disabled", "true");
		}
		await user.click(
			screen.getByRole("button", {
				name: /^Ver Arriendo, \$650\.000(,|$)/
			})
		);
		const detail = within(await screen.findByRole("dialog"));
		expect(
			detail.queryByRole("button", { name: "Editar" })
		).not.toBeInTheDocument();
		await user.click(
			detail.getAllByRole("button", { name: "Cerrar" }).at(-1)!
		);

		await chooseMonthAction("Abrir mes");

		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: "Diciembre 2026" })
			).toBeInTheDocument()
		);
		expect(
			card("Hogar").getByRole("button", {
				name: "Agregar asiento en Hogar"
			})
		).toBeInTheDocument();
	});

	it("warns about the closed months a deletion left as they were", async () => {
		const user = userEvent.setup();
		months.get("2027-1")!.period.closedAt = "2026-12-08T13:00:00.000Z";
		await renderDecember();

		const editor = await openEditor(user, /^Ver Arriendo, \$650\.000(,|$)/);
		await user.click(
			editor.getByRole("radio", { name: "Este y los siguientes" })
		);
		await user.click(editor.getByRole("button", { name: /^Eliminar/ }));
		await user.click(
			await screen.findByRole("button", {
				name: /^(Sí, eliminar|Eliminar)/
			})
		);

		await untilVisible(() =>
			expect(
				screen.getByText(
					"No se aplicó en enero 2027: ese mes está cerrado."
				)
			).toBeInTheDocument()
		);
	});

	it("sends the rest of a section to a contact and changes it in one entry", async () => {
		const user = userEvent.setup();
		await renderDecember();

		await user.click(
			screen.getByRole("button", { name: "Acciones de Hogar" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Editar sección" })
		);
		const sectionEditor = dialog("Editar Hogar");
		await untilVisible(() =>
			expect(
				sectionEditor.getByRole("radio", { name: "Prici" })
			).toBeInTheDocument()
		);
		await user.click(sectionEditor.getByRole("radio", { name: "Prici" }));
		await user.click(
			sectionEditor.getByRole("button", { name: "Guardar cambios" })
		);
		await untilVisible(() =>
			expect(card("Hogar").getByText("Resto a Prici")).toBeInTheDocument()
		);

		const rowEditor = await openEditor(user, /^Ver Internet/);
		await untilVisible(() =>
			expect(
				rowEditor.getByRole("radio", { name: "Prici, como la sección" })
			).toHaveAttribute("aria-checked", "true")
		);
		await user.click(
			within(
				rowEditor.getByRole("radiogroup", {
					name: "Contacto al que va el resto"
				})
			).getByRole("radio", { name: "Juan" })
		);
		await user.click(
			rowEditor.getByRole("button", { name: "Guardar cambios" })
		);

		await untilVisible(() =>
			expect(card("Hogar").getByText("Resto a Juan")).toBeInTheDocument()
		);
		expect(updatedRows).toEqual([
			{ body: { splitContactId: "c-juan" }, scope: "this" }
		]);
	});

	it("adds a dated item to an entry once its amount is zero and makes its amount the sum of the items", async () => {
		const user = userEvent.setup();
		await renderDecember();

		const amountEditor = await openEditor(
			user,
			/^Ver Supermercado, \$98\.050(,|$)/
		);
		expect(
			amountEditor.queryByRole("button", { name: "Agregar ítem" })
		).not.toBeInTheDocument();
		await user.clear(amountEditor.getByLabelText("Monto"));
		await user.type(amountEditor.getByLabelText("Monto"), "0");
		await user.click(
			amountEditor.getByRole("button", { name: "Guardar cambios" })
		);
		await untilVisible(() =>
			expect(
				screen.getByRole("button", {
					name: /^Ver Supermercado, \$0(,|$)/
				})
			).toBeInTheDocument()
		);

		const editor = await openEditor(user, /^Ver Supermercado, \$0(,|$)/);
		await user.click(editor.getByRole("button", { name: "Agregar ítem" }));
		await user.type(editor.getByLabelText("Descripción del ítem"), "Jumbo");
		await user.type(editor.getByLabelText("Monto del ítem"), "45990");
		await pickCalendarDate(
			user,
			editor.getByRole("button", { name: /^Fecha del ítem:/ }),
			"2026-11-28"
		);
		await user.click(editor.getByRole("button", { name: "Agregar ítem" }));

		await untilVisible(() =>
			expect(
				editor.getByRole("button", { name: "Editar ítem Jumbo" })
			).toBeInTheDocument()
		);
		expect(createdItems).toEqual([
			{
				description: "Jumbo",
				amount: 45990,
				date: "2026-11-28",
				shareType: null,
				shareValue: null
			}
		]);
		expect(editor.queryByLabelText("Monto")).not.toBeInTheDocument();
		expect(editor.getByLabelText("Total")).toHaveTextContent("$45.990");
		expect(editor.getByText("Es la suma de su ítem.")).toBeInTheDocument();
		expect(editor.getByText("28 nov")).toBeInTheDocument();

		await user.click(editor.getByRole("button", { name: "Cancelar" }));
		await untilVisible(() =>
			expect(
				screen.getByRole("button", {
					name: /^Ver Supermercado, \$45\.990(,|$)/
				})
			).toBeInTheDocument()
		);
		expect(card("Hogar").getByText("1 ítem")).toBeInTheDocument();
	});

	it("creates a section, connecting it with the one of earlier months, and deletes it", async () => {
		const user = userEvent.setup();
		await renderDecember();

		await user.click(
			screen.getByRole("button", { name: "Nueva sección de salida" })
		);
		answerPending();
		const editor = dialog("Nueva sección de salida");
		await user.type(editor.getByLabelText("Nombre"), "mascotas");
		expect(
			editor.getByText(/Ya usaste “Mascotas” en otros meses/)
		).toBeInTheDocument();
		expect(
			editor.getByRole("radio", { name: "Conectar con Mascotas" })
		).toHaveAttribute("aria-checked", "true");
		await user.click(editor.getByRole("button", { name: "Crear sección" }));

		await untilVisible(() =>
			expect(
				screen.getByRole("article", { name: /^mascotas/ })
			).toBeInTheDocument()
		);
		expect(createdSections).toEqual([
			{
				name: "mascotas",
				type: "expense",
				shareValue: 100,
				autoPaid: false,
				countsInTotal: true,
				recurringByDefault: false,
				code: "mascotas"
			}
		]);

		await user.click(
			screen.getByRole("button", { name: "Acciones de mascotas" })
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Eliminar sección" })
		);
		const confirm = dialog("Eliminar mascotas");
		await user.click(
			confirm.getByRole("button", { name: "Eliminar sección" })
		);

		await untilVisible(() =>
			expect(
				screen.queryByRole("article", { name: /^mascotas/ })
			).not.toBeInTheDocument()
		);
		expect(deletedSections).toEqual(["mascotas"]);
	});

	it("creates a month that does not exist yet and shows it", async () => {
		const user = userEvent.setup();
		await renderMonths("/months/2027/2");

		await untilVisible(() =>
			expect(
				screen.getByRole("heading", {
					name: "Febrero 2027 todavía no existe"
				})
			).toBeInTheDocument()
		);
		expect(document.title).toBe("Febrero 2027 · Arqueo");
		await user.click(
			within(
				screen.getByRole("region", {
					name: "Febrero 2027 todavía no existe"
				})
			).getByRole("button", { name: "Crear febrero 2027" })
		);

		await untilVisible(() =>
			expect(
				screen.getByRole("group", { name: "Saldo del mes" })
			).toBeInTheDocument()
		);
		expect(createdPeriods).toEqual([{ year: 2027, month: 2 }]);
		expect(
			within(screen.getByRole("navigation", { name: "Meses" })).getByRole(
				"link",
				{ name: "Febrero 2027, proyección" }
			)
		).toHaveAttribute("aria-current", "page");
		expect(screen.getByText("Nada")).toBeInTheDocument();
	});

	it("creates the month after the last one from the strip and goes to it", async () => {
		const user = userEvent.setup();
		await renderDecember();

		await user.click(
			screen.getByRole("button", { name: "Crear febrero 2027" })
		);

		await untilVisible(() =>
			expect(TestBed.inject(Router).url).toBe("/months/2027/2")
		);
		expect(createdPeriods).toEqual([{ year: 2027, month: 2 }]);
	});

	it("creates a month between others from the dialog and goes to it", async () => {
		const user = userEvent.setup();
		months.delete("2026-11");
		await renderDecember();

		await user.click(screen.getByRole("button", { name: "Otro mes" }));
		await user.click(
			within(
				await screen.findByRole("dialog", { name: "Crear otro mes" })
			).getByRole("button", { name: "Crear noviembre 2026" })
		);

		await untilVisible(() =>
			expect(
				screen.getByRole("link", { name: "Noviembre 2026" })
			).toHaveAttribute("aria-current", "page")
		);
		expect(TestBed.inject(Router).url).toBe("/months/2026/11");
		expect(createdPeriods).toEqual([{ year: 2026, month: 11 }]);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	describe("deleting the month shown", () => {
		async function deleteShownMonth(user: UserEvent, name: string) {
			await user.click(
				screen.getByRole("button", { name: `Acciones de ${name}` })
			);
			await user.click(
				await screen.findByRole("menuitem", { name: "Eliminar mes" })
			);
			await user.click(
				within(
					await screen.findByRole("dialog", {
						name: `Eliminar ${name}`
					})
				).getByRole("button", { name: "Eliminar mes" })
			);
		}

		it("goes to the latest earlier month and drops it from the strip", async () => {
			const user = userEvent.setup();
			await renderDecember();

			await deleteShownMonth(user, "diciembre 2026");

			await untilVisible(() =>
				expect(TestBed.inject(Router).url).toBe("/months/2026/11")
			);
			await untilVisible(() =>
				expect(
					screen.getByRole("group", { name: "Saldo del mes" })
				).toBeInTheDocument()
			);
			expect(deletedPeriods).toEqual(["2026-12"]);
			expect(
				screen.queryByRole("link", { name: "Diciembre 2026" })
			).not.toBeInTheDocument();
			expect(screen.queryByText("Arriendo")).not.toBeInTheDocument();
			expect(
				screen.getByRole("heading", {
					level: 1,
					name: "Noviembre 2026"
				})
			).toHaveFocus();
		});

		it("goes to the following month when there is no earlier one", async () => {
			const user = userEvent.setup();
			months.delete("2026-11");
			await renderDecember();

			await deleteShownMonth(user, "diciembre 2026");

			await untilVisible(() =>
				expect(TestBed.inject(Router).url).toBe("/months/2027/1")
			);
		});

		it("shows the current month as missing when it was the only one", async () => {
			const user = userEvent.setup();
			months.delete("2026-11");
			months.delete("2027-1");
			await renderDecember();

			await deleteShownMonth(user, "diciembre 2026");
			await waitFor(() => {
				httpTesting
					.match(({ method }) => method === "DELETE")
					.forEach(answer);
				expect(
					screen.queryByRole("group", { name: "Saldo del mes" })
				).not.toBeInTheDocument();
			});
			expect(screen.queryByText("Arriendo")).not.toBeInTheDocument();
			expect(screen.getByText("Cargando el mes")).toBeInTheDocument();

			await untilVisible(() =>
				expect(
					screen.getByRole("heading", {
						name: "Diciembre 2026 todavía no existe"
					})
				).toBeInTheDocument()
			);
			expect(TestBed.inject(Router).url).toBe("/months/2026/12");
			expect(screen.getByText(/parte vacío/)).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: /^Acciones de/ })
			).not.toBeInTheDocument();
		});

		it("goes to the current month when the only one was another", async () => {
			const user = userEvent.setup();
			months.delete("2026-11");
			months.delete("2026-12");
			await renderMonths("/months/2027/1");
			await untilVisible(() =>
				expect(
					screen.getByRole("group", { name: "Saldo del mes" })
				).toBeInTheDocument()
			);

			await deleteShownMonth(user, "enero 2027");

			await untilVisible(() =>
				expect(
					screen.getByRole("heading", {
						name: "Diciembre 2026 todavía no existe"
					})
				).toBeInTheDocument()
			);
			expect(TestBed.inject(Router).url).toBe("/months/2026/12");
		});

		it("leaves the month without an error when it was already gone", async () => {
			const user = userEvent.setup();
			await renderDecember();
			months.delete("2026-12");

			await deleteShownMonth(user, "diciembre 2026");

			await untilVisible(() =>
				expect(TestBed.inject(Router).url).toBe("/months/2026/11")
			);
			expect(
				screen.queryByText("El mes no existe.")
			).not.toBeInTheDocument();
		});
	});

	describe("ordering and deleting sections", () => {
		const ORDER_URL = `${BASE}/periods/2026/12/sections/order`;

		function expenseSections() {
			return within(screen.getByRole("region", { name: "Salidas" }))
				.getAllByRole("article")
				.map(article =>
					within(article).getByRole("heading").textContent.trim()
				);
		}

		async function chooseAction(name: string, action: string) {
			const user = userEvent.setup();
			await user.click(
				screen.getByRole("button", { name: `Acciones de ${name}` })
			);
			await user.click(
				await screen.findByRole("menuitem", { name: action })
			);
		}

		it("moves a section at once, saves the order of both pages and keeps the focus", async () => {
			await renderDecember();

			await chooseAction("Personales", "Subir");

			await waitFor(() =>
				expect(expenseSections()).toEqual(["Personales", "Hogar"])
			);
			expect(savedOrders).toEqual([]);
			await waitFor(() =>
				expect(
					screen.getByRole("button", {
						name: "Acciones de Personales"
					})
				).toHaveFocus()
			);
			await untilVisible(() =>
				expect(savedOrders).toEqual([
					["s-work", "s-personal", "s-home"]
				])
			);
			expect(expenseSections()).toEqual(["Personales", "Hogar"]);
		});

		it("saves a move made while another one is being saved, after it", async () => {
			const user = userEvent.setup();
			await renderDecember();
			const handle = () =>
				screen.getByRole("button", { name: "Mover Personales" });

			handle().focus();
			await user.keyboard("{ArrowUp}");
			await waitFor(() =>
				expect(expenseSections()).toEqual(["Personales", "Hogar"])
			);
			expect(handle()).toHaveFocus();
			await user.keyboard("{ArrowDown}");
			await waitFor(() =>
				expect(expenseSections()).toEqual(["Hogar", "Personales"])
			);
			expect(httpTesting.match(ORDER_URL).map(answer)).toHaveLength(1);

			await untilVisible(() =>
				expect(savedOrders).toEqual([
					["s-work", "s-personal", "s-home"],
					["s-work", "s-home", "s-personal"]
				])
			);
			expect(expenseSections()).toEqual(["Hogar", "Personales"]);
		});

		it("keeps the last order when it is saved while the month is still reloading", async () => {
			await renderDecember();
			const sectionsUrl = `${BASE}/periods/2026/12/sections`;

			await chooseAction("Personales", "Subir");
			await waitFor(() =>
				expect(expenseSections()).toEqual(["Personales", "Hogar"])
			);
			answer(httpTesting.expectOne(ORDER_URL));
			const stale = await waitFor(() =>
				httpTesting.expectOne(sectionsUrl)
			);

			await chooseAction("Personales", "Bajar");
			await waitFor(() =>
				expect(expenseSections()).toEqual(["Hogar", "Personales"])
			);
			answer(httpTesting.expectOne(ORDER_URL));

			await waitFor(() => expect(stale.cancelled).toBe(true));
			await untilVisible(() =>
				expect(expenseSections()).toEqual(["Hogar", "Personales"])
			);
			expect(savedOrders.at(-1)).toEqual([
				"s-work",
				"s-home",
				"s-personal"
			]);
		});

		it("puts the section back and says so when the order cannot be saved", async () => {
			await renderDecember();

			await chooseAction("Personales", "Subir");
			await waitFor(() =>
				expect(expenseSections()).toEqual(["Personales", "Hogar"])
			);
			httpTesting
				.expectOne(ORDER_URL)
				.flush(null, { status: 500, statusText: "Error" });

			await waitFor(() =>
				expect(expenseSections()).toEqual(["Hogar", "Personales"])
			);
			expect(
				await screen.findByText(
					"No se pudo guardar el orden de las secciones. Inténtalo de nuevo."
				)
			).toBeInTheDocument();
		});

		it("deletes a section with its entries after warning how many and how much", async () => {
			const user = userEvent.setup();
			await renderDecember();

			await chooseAction("Hogar", "Eliminar sección");
			const confirm = dialog("Eliminar Hogar");
			expect(
				confirm.getByText(
					"Se eliminarán también sus 3 asientos de diciembre, por $773.040. Los otros meses no cambian."
				)
			).toBeInTheDocument();
			await user.click(
				confirm.getByRole("button", {
					name: "Eliminar sección y asientos"
				})
			);

			await untilVisible(() =>
				expect(expenseSections()).toEqual(["Personales"])
			);
			expect(deletedSections).toEqual(["Hogar"]);
		});
	});

	describe("ordering the rows of a section", () => {
		const ORDER_URL = `${BASE}/periods/2026/12/sections/s-home/transactions/order`;

		function homeRows() {
			return card("Hogar")
				.getAllByRole("button", { name: /^Ver / })
				.map(button =>
					button
						.getAttribute("aria-label")!
						.replace(/^Ver ([^,]+).*/, "$1")
				);
		}

		async function moveUp(name: string) {
			const user = userEvent.setup();
			screen.getByRole("button", { name: `Mover ${name}` }).focus();
			await user.keyboard("{ArrowUp}");
		}

		it("moves a row at once, saves the order of its section and keeps the focus", async () => {
			await renderDecember();
			const [first, second, ...rest] = homeRows();

			await moveUp(second);

			const expected = [second, first, ...rest];
			await waitFor(() => expect(homeRows()).toEqual(expected));
			expect(savedRowOrders).toEqual([]);
			expect(
				screen.getByRole("button", { name: `Mover ${second}` })
			).toHaveFocus();
			await untilVisible(() => expect(savedRowOrders).toHaveLength(1));
			expect(savedRowOrders[0].id).toBe("s-home");
			answerPending();
			await waitFor(() => expect(homeRows()).toEqual(expected));
		});

		it("puts the row back and says so when the order cannot be saved", async () => {
			await renderDecember();
			const before = homeRows();

			await moveUp(before[1]);
			await waitFor(() => expect(homeRows()).not.toEqual(before));
			httpTesting
				.expectOne(ORDER_URL)
				.flush(null, { status: 500, statusText: "Error" });

			await waitFor(() => expect(homeRows()).toEqual(before));
			expect(
				await screen.findByText(
					"No se pudo guardar el orden de los asientos. Inténtalo de nuevo."
				)
			).toBeInTheDocument();
		});
	});

	describe("marking a section as paid", () => {
		const PAID_URL = `${BASE}/periods/2026/12/sections/s-home/transactions`;

		function paidBox(name: string) {
			return screen.getByRole("checkbox", { name: `Pagado: ${name}` });
		}

		async function markHomePaid() {
			const user = userEvent.setup();
			await user.click(
				screen.getByRole("button", { name: "Acciones de Hogar" })
			);
			await user.click(
				await screen.findByRole("menuitem", {
					name: "Marcar todos como pagados"
				})
			);
			await waitFor(() =>
				expect(paidBox("Supermercado")).toHaveAttribute(
					"aria-checked",
					"true"
				)
			);
		}

		it("shows them paid at once, sends one request and reloads the month", async () => {
			await renderDecember();

			await markHomePaid();
			expect(paidBox("Internet")).toHaveAttribute("aria-checked", "true");
			expect(paidSections).toEqual([]);

			await untilVisible(() =>
				expect(
					card("Hogar").getByText("3 de 3 pagados")
				).toBeInTheDocument()
			);
			expect(paidSections).toEqual([
				{ id: "s-home", body: { paid: true } }
			]);
			expect(paidBodies).toEqual([]);
			expect(paidBox("Gimnasio")).toHaveAttribute(
				"aria-checked",
				"false"
			);
		});

		it("puts back the unpaid ones and says so when it fails", async () => {
			await renderDecember();

			await markHomePaid();
			httpTesting
				.expectOne(PAID_URL)
				.flush(null, { status: 500, statusText: "Error" });

			expect(
				await screen.findByText(
					"No se pudieron marcar los asientos. Inténtalo de nuevo."
				)
			).toBeInTheDocument();
			expect(paidBox("Internet")).toHaveAttribute(
				"aria-checked",
				"false"
			);
			expect(paidBox("Arriendo")).toHaveAttribute("aria-checked", "true");
		});

		it("reloads the month when the section no longer exists", async () => {
			await renderDecember();

			await markHomePaid();
			const december = months.get("2026-12")!;
			december.sections = december.sections.filter(
				({ id }) => id !== "s-home"
			);
			december.rows = december.rows.filter(
				({ sectionId }) => sectionId !== "s-home"
			);
			failure(
				httpTesting.expectOne(PAID_URL),
				404,
				"SECTION_NOT_FOUND",
				"The section does not exist"
			);

			await untilVisible(() =>
				expect(
					screen.queryByRole("article", { name: "Hogar" })
				).not.toBeInTheDocument()
			);
		});
	});

	describe("collapsing sections", () => {
		function foldButton(action: "Contraer" | "Expandir", name: string) {
			return screen.getByRole("button", { name: `${action} ${name}` });
		}

		it("hides the entries, keeps the focus and still lets the section move", async () => {
			const user = userEvent.setup();
			await renderDecember();
			const fold = foldButton("Contraer", "Hogar");

			await user.click(fold);

			await waitFor(() =>
				expect(fold).toHaveAccessibleName("Expandir Hogar")
			);
			expect(fold).toHaveFocus();
			expect(card("Hogar").getByText("1 de 3 pagados")).toBeVisible();
			expect(
				screen.queryByRole("button", { name: /^Ver Arriendo/ })
			).not.toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: /^Ver Gimnasio/ })
			).toBeInTheDocument();
			screen.getByRole("button", { name: "Mover Hogar" }).focus();
			await user.keyboard("{ArrowDown}");

			await untilVisible(() =>
				expect(savedOrders).toEqual([
					["s-work", "s-personal", "s-home"]
				])
			);
			expect(foldButton("Expandir", "Hogar")).toBeInTheDocument();
		});

		it("collapses and expands both pages from the toolbar", async () => {
			const user = userEvent.setup();
			await renderDecember();
			const names = ["Trabajo", "Hogar", "Personales"];

			await user.click(
				screen.getByRole("button", { name: "Contraer todo" })
			);
			await waitFor(() =>
				names.forEach(name => foldButton("Expandir", name))
			);
			expect(
				screen.queryByRole("button", { name: /^Ver / })
			).not.toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Expandir todo" })
			);

			await waitFor(() =>
				names.forEach(name => foldButton("Contraer", name))
			);
		});

		it("keeps a section collapsed in another month by its code and type", async () => {
			const user = userEvent.setup();
			months.get("2027-1")!.sections.push(
				section("s-extra-jan", "Extras", "expense", {
					code: "trabajo-2"
				}),
				section("s-home-jan", "Casa", "income", { code: "hogar" })
			);
			await renderDecember();
			await user.click(foldButton("Contraer", "Trabajo"));
			await user.click(foldButton("Contraer", "Hogar"));

			await TestBed.inject(Router).navigateByUrl("/months/2027/1");

			await untilVisible(() =>
				expect(foldButton("Contraer", "Casa")).toBeInTheDocument()
			);
			expect(foldButton("Expandir", "Trabajo")).toBeInTheDocument();
			expect(foldButton("Contraer", "Extras")).toBeInTheDocument();
		});

		it("expands a collapsed section when an entry is added to it with the floating button", async () => {
			const user = userEvent.setup();
			await renderDecember();
			await user.click(
				screen.getByRole("button", { name: "Contraer todo" })
			);

			await user.click(
				screen.getByRole("button", { name: "Agregar asiento" })
			);
			answerPending();
			const editor = within(await screen.findByRole("dialog"));
			await user.type(editor.getByLabelText("Monto"), "12000");
			await user.type(editor.getByLabelText("Descripción"), "Luz");
			await user.click(editor.getByRole("radio", { name: "Hogar" }));
			await user.click(editor.getByRole("button", { name: "Agregar" }));

			await untilVisible(() =>
				expect(
					screen.getByRole("button", { name: /^Ver Luz/ })
				).toBeInTheDocument()
			);
			expect(foldButton("Contraer", "Hogar")).toBeInTheDocument();
			expect(foldButton("Expandir", "Personales")).toBeInTheDocument();
		});
	});

	describe("section form", () => {
		it("creates an entry section with only what applies to it", async () => {
			const user = userEvent.setup();
			await renderDecember();

			await user.click(
				screen.getByRole("button", { name: "Nueva sección de entrada" })
			);
			answerPending();
			const editor = dialog("Nueva sección de entrada");
			await user.type(editor.getByLabelText("Nombre"), "Arriendos");
			await user.click(
				editor.getByRole("button", { name: "Crear sección" })
			);

			await untilVisible(() =>
				expect(
					screen.getByRole("article", { name: /^Arriendos/ })
				).toBeInTheDocument()
			);
			expect(createdSections).toEqual([
				{
					name: "Arriendos",
					type: "income",
					countsInTotal: true,
					recurringByDefault: false
				}
			]);
		});
	});

	describe("split incomes", () => {
		it("splits an income with a contact and counts only my part", async () => {
			const user = userEvent.setup();
			await renderDecember();

			await user.click(
				screen.getByRole("button", {
					name: "Agregar asiento en Trabajo"
				})
			);
			const editor = dialog("Nuevo asiento");
			await user.type(editor.getByLabelText("Monto"), "400000");
			await user.type(editor.getByLabelText("Descripción"), "Freelance");
			await user.click(
				editor.getByRole("radio", {
					name: "No, una parte es de otra persona"
				})
			);
			await user.type(editor.getByLabelText("Tu parte"), "60");
			await untilVisible(() =>
				expect(
					editor.getByRole("radiogroup", {
						name: "Los otros $160.000 son de"
					})
				).toBeInTheDocument()
			);
			await user.click(
				within(
					editor.getByRole("radiogroup", {
						name: "Los otros $160.000 son de"
					})
				).getByRole("radio", { name: "Juan" })
			);
			await user.click(editor.getByRole("button", { name: "Agregar" }));

			await untilVisible(() =>
				expect(
					card("Trabajo").getByText("$160.000 para Juan")
				).toBeInTheDocument()
			);
			expect(
				card("Trabajo").getByText("mía $240.000")
			).toBeInTheDocument();
			expect(createdRows).toEqual([
				{
					body: {
						sectionId: "s-work",
						description: "Freelance",
						amount: 400000,
						shareType: "percent",
						shareValue: 60,
						splitContactId: "c-juan",
						recurring: true
					},
					scope: "this"
				}
			]);
			await untilVisible(() =>
				expect(
					screen.getByRole("group", { name: "Saldo del mes" })
				).toHaveTextContent("$2.273.490")
			);
		});
	});
});
