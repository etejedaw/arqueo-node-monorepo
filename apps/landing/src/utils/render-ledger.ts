import { currentMonth, ledgerTotals, money, ownShare, sum } from "./ledger";
import type {
	ExpenseRow,
	ExpenseSection,
	IncomeRow,
	IncomeSection,
	LedgerState,
	LedgerTotals,
	Month,
	PageId
} from "./ledger.model";

const percent = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });

const PILL =
	"inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors pointer-coarse:min-h-11";
const SOLID_PILL = `${PILL} bg-surface text-fg ring-1 ring-line-strong hover:ring-fg-muted`;
const GHOST_PILL = `${PILL} text-fg-secondary hover:bg-tint hover:text-fg`;
const ROUND_BUTTON =
	"grid size-11 shrink-0 place-items-center rounded-full text-fg transition-colors";
const PAGE = "min-w-0 flex-col gap-8 px-5 pt-6 pb-5 lg:px-10 lg:pt-10 lg:pb-9";
const TOTAL = "flex flex-col gap-1.5 rounded-[14px] px-4.5 py-4";
const TOTAL_FIGURE =
	"font-display text-2xl leading-tight font-semibold tabular-nums";

export function renderLedger(state: LedgerState, flashNewRows = false): string {
	const totals = ledgerTotals(state);
	return `
		${renderTopbar(state)}
		${
			state.view === "ana"
				? renderAna(state, totals)
				: renderMonth(state, totals, flashNewRows)
		}`;
}

export function describeLedger(state: LedgerState): string {
	const totals = ledgerTotals(state);
	return state.view === "ana"
		? `Resumen de Ana: le toca pagar ${money(totals.anaTotal)}.`
		: `Saldo de ${currentMonth(state).name}: ${money(totals.balance)}. Por pagar: ${money(totals.pending)}.`;
}

function percentOf(amount: number, income: number): string {
	const sign = amount < 0 ? "−" : "";
	return `${sign}${percent.format((Math.abs(amount) / income) * 100)}%`;
}

function icon(name: string, className = "text-lg"): string {
	return `<span class="material-icons leading-none select-none ${className}" aria-hidden="true">${name}</span>`;
}

function renderTopbar(state: LedgerState): string {
	const isNight = state.theme === "noche";
	return `
		<div class="mb-6 flex items-center gap-2 lg:mb-8">
			<span class="mr-auto flex items-center gap-2 font-display text-[19px] font-bold tracking-[-0.03em]"><span class="size-[22px] rounded-md bg-fg" aria-hidden="true"></span>arqueo</span>
			<button type="button" data-action="theme" class="${ROUND_BUTTON} hover:bg-tint" aria-label="Cambiar a modo ${isNight ? "día" : "noche"}">${icon(isNight ? "light_mode" : "dark_mode")}</button>
			<span class="grid size-8 place-items-center rounded-full bg-fg text-xs font-semibold text-canvas" aria-hidden="true">E</span>
		</div>`;
}

function renderMonth(
	state: LedgerState,
	totals: LedgerTotals,
	flashNewRows: boolean
): string {
	const month = currentMonth(state);
	const incomePage = `
		${month.income.map(section => renderIncome(section, state, flashNewRows)).join("")}
		<div class="mt-auto">
			<div class="${TOTAL} bg-tint"><span class="text-[13px] font-medium text-fg-muted">Total entradas</span><strong class="${TOTAL_FIGURE} text-income">${money(totals.income)}</strong></div>
		</div>`;
	const expensePage = `
		${month.expenses.map(section => renderExpenses(section, state, totals.income, flashNewRows)).join("")}
		<div class="mt-auto grid gap-2.5 sm:grid-cols-2">
			<div class="${TOTAL} bg-tint"><span class="text-[13px] font-medium text-fg-muted">Total salidas</span><strong class="${TOTAL_FIGURE} text-expense">${money(totals.expenses)}</strong></div>
			<div class="${TOTAL} bg-balance-surface"><span class="text-[13px] font-medium text-balance-label">Saldo</span><strong class="${TOTAL_FIGURE} text-balance-figure">${money(totals.balance)}</strong></div>
		</div>`;

	return `
		${renderMonthHead(state, month)}
		${renderBalance(totals)}
		<div class="mb-4 flex items-center justify-end gap-2">
			${renderPageSwitch(state.page)}
			<button type="button" data-action="expand" class="${GHOST_PILL} max-sm:w-11 max-sm:justify-center max-sm:!px-0">${icon("unfold_more")}<span class="max-sm:sr-only">Expandir todo</span></button>
			<button type="button" data-action="collapse" class="${GHOST_PILL} max-sm:w-11 max-sm:justify-center max-sm:!px-0">${icon("unfold_less")}<span class="max-sm:sr-only">Contraer todo</span></button>
		</div>
		<div class="grid overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-line-strong lg:grid-cols-2">
			${renderPage("income", "Entradas", state.page, incomePage)}
			${renderPage("expense", "Salidas", state.page, expensePage)}
		</div>`;
}

function renderMonthHead(state: LedgerState, month: Month): string {
	const isJanuary = state.monthId === "january";
	const step = (target: string, label: string, name: string, off: boolean) =>
		`<button type="button" data-action="month" data-value="${target}" data-key="step-${target}" aria-label="${label}" class="${ROUND_BUTTON} bg-surface ring-1 ring-line-strong hover:ring-fg-muted disabled:cursor-default disabled:opacity-40" ${off ? "disabled" : ""}>${icon(name)}</button>`;
	const tab = (target: string, label: string, year: number) => {
		const isCurrent = state.monthId === target;
		return `<button type="button" data-action="month" data-value="${target}" data-key="tab-${target}" aria-pressed="${isCurrent}" class="${isCurrent ? SOLID_PILL : GHOST_PILL}">${label} <span class="text-fg-muted">${year}</span></button>`;
	};
	const january = state.januaryCreated
		? tab("january", "Ene", 2027)
		: `<button type="button" data-action="month" data-value="january" data-key="tab-january" aria-label="Crear enero 2027" class="${PILL} border border-dashed border-fg-muted text-fg-secondary hover:border-brand hover:text-brand">${icon("add", "text-base")}Ene</button>`;

	return `
		<div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
			<div class="flex items-center gap-3 max-md:justify-between">
				${step("december", "Ir a diciembre", "arrow_back", !isJanuary)}
				<h2 class="font-display text-[28px] leading-none font-semibold tracking-[-0.03em] md:text-[32px]">${month.name} <span class="font-medium text-fg-muted tabular-nums">${month.year}</span></h2>
				${step("january", "Ir a enero", "arrow_forward", isJanuary || !state.januaryCreated)}
			</div>
			<button type="button" data-action="view" data-value="ana" class="${SOLID_PILL} self-start md:self-auto">${icon("group")}Resumen de Ana</button>
		</div>
		<div class="mt-2.5 flex gap-1.5">${tab("december", "Dic", 2026)}${january}</div>`;
}

function renderBalance(totals: LedgerTotals): string {
	const figure = (label: string, amount: string, className: string) =>
		`<div class="flex min-h-9 items-center justify-between border-line-strong text-sm not-last:border-b"><dt class="text-fg-secondary">${label}</dt><dd class="font-semibold tabular-nums ${className}">${amount}</dd></div>`;
	return `
		<div class="mt-6 mb-5 flex flex-col gap-4 lg:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
			<div>
				<p class="text-[13px] font-medium text-fg-muted">Saldo del mes</p>
				<p class="mt-2.5 font-display text-[clamp(40px,14vw,54px)] leading-[0.95] font-semibold tracking-[-0.05em] whitespace-nowrap tabular-nums md:text-[64px] lg:text-[88px]">${money(totals.balance)}</p>
				${totals.income > 0 ? `<p class="mt-2.5 text-[13px] text-fg-muted tabular-nums">${percentOf(totals.balance, totals.income)} de las entradas</p>` : ""}
			</div>
			<dl class="lg:w-[290px]">
				${figure("Entradas", money(totals.income), "text-income")}
				${figure("Salidas", money(totals.expenses), "text-expense")}
				${totals.pending === 0 ? figure("Por pagar", "Nada", "font-normal text-fg-muted") : figure("Por pagar", money(totals.pending), "text-warning")}
			</dl>
		</div>`;
}

function renderPageSwitch(current: PageId): string {
	const option = (page: PageId, label: string) =>
		`<button type="button" data-action="page" data-value="${page}" data-key="page-${page}" aria-pressed="${page === current}" class="min-h-11 flex-1 rounded-full px-4 text-sm font-medium text-fg-secondary aria-pressed:bg-surface aria-pressed:text-fg aria-pressed:shadow-sm">${label}</button>`;
	return `<div class="flex min-w-0 flex-1 rounded-full bg-tint p-1 lg:hidden" role="group" aria-label="Página del libro">${option("income", "Entradas")}${option("expense", "Salidas")}</div>`;
}

function renderPage(
	page: PageId,
	title: string,
	current: PageId,
	content: string
): string {
	const visibility = page === current ? "flex" : "hidden lg:flex";
	const divider = page === "expense" ? "lg:border-l lg:border-line" : "";
	return `
		<section class="${PAGE} ${visibility} ${divider}" aria-label="${title}">
			<h3 class="font-display text-[28px] leading-none font-semibold tracking-[-0.02em]">${title}</h3>
			${content}
		</section>`;
}

function renderSection(
	name: string,
	state: LedgerState,
	head: { percent?: string; amount: string; details?: string },
	rows: string
): string {
	const isCollapsed = state.collapsed.has(name);
	return `
		<div>
			<div class="pb-2.5">
				<div class="flex items-center gap-2">
					<button type="button" data-action="section" data-value="${name}" data-key="section-${name}" aria-expanded="${!isCollapsed}" aria-label="${isCollapsed ? "Expandir" : "Contraer"} ${name}" class="flex min-h-9 flex-1 items-center gap-1 text-left pointer-coarse:min-h-11">${icon("expand_more", `text-xl text-fg-muted ${isCollapsed ? "-rotate-90" : ""}`)}<span class="text-[15px] font-semibold">${name}</span>${head.percent ? `<span class="text-[13px] text-fg-muted tabular-nums">· ${head.percent}</span>` : ""}</button>
					<span class="text-[13px] font-medium text-fg-secondary tabular-nums">${head.amount}</span>
				</div>
				${head.details ? `<div class="flex items-baseline gap-2 pl-6 text-[13px] text-fg-muted">${head.details}</div>` : ""}
			</div>
			${isCollapsed ? "" : `<ul class="border-b border-line">${rows}</ul>`}
		</div>`;
}

function renderIncome(
	section: IncomeSection,
	state: LedgerState,
	flashNewRows: boolean
): string {
	const rows = section.rows.map(row =>
		renderRow(row, flashNewRows, {
			amount: money(row.amount),
			chips: row.owedByAna ? ["Ana"] : []
		})
	);
	return renderSection(
		section.name,
		state,
		{ amount: money(sum(section.rows.map(row => row.amount))) },
		rows.join("")
	);
}

function renderExpenses(
	section: ExpenseSection,
	state: LedgerState,
	income: number,
	flashNewRows: boolean
): string {
	const own = (row: ExpenseRow) => ownShare(row, section, state.sharePercent);
	const spent = sum(section.rows.map(own));
	const paidCount = section.rows.filter(row => row.paid).length;
	const paidText = `${paidCount} de ${section.rows.length} pagados`;
	const details = section.shared
		? `<span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">${paidText} · <button type="button" data-action="share" class="relative inline-flex items-center gap-1 font-medium text-brand after:absolute after:-inset-x-2 after:-inset-y-3" aria-label="Cambiar mi parte del Hogar, ahora ${state.sharePercent}%"><span class="underline decoration-dotted underline-offset-4">Mi parte ${state.sharePercent}%</span>${icon("swap_horiz", "text-base")}</button></span><span class="text-xs whitespace-nowrap tabular-nums">de ${money(sum(section.rows.map(row => row.amount)))}</span>`
		: `<span>${paidText}</span>`;
	const rows = section.rows.map(row =>
		renderRow(row, flashNewRows, {
			amount: money(row.amount),
			chips: [],
			own: own(row) === row.amount ? undefined : `mía ${money(own(row))}`,
			checkbox: `<label class="-ml-[11px] grid w-11 shrink-0 cursor-pointer place-items-center"><input class="paid-check" type="checkbox" data-paid="${row.id}" data-key="paid-${row.id}" ${row.paid ? "checked" : ""} aria-label="Pagado: ${row.description}"></label>`,
			isDimmed: row.paid
		})
	);
	return renderSection(
		section.name,
		state,
		{
			percent: percentOf(spent, income),
			amount: money(spent),
			details
		},
		rows.join("")
	);
}

function renderRow(
	row: IncomeRow | ExpenseRow,
	flashNewRows: boolean,
	parts: {
		amount: string;
		chips: string[];
		own?: string;
		checkbox?: string;
		isDimmed?: boolean;
	}
): string {
	const chips = [row.installment, ...parts.chips]
		.filter(Boolean)
		.map(
			chip =>
				`<span class="rounded-full bg-tint px-2 py-0.5 text-xs font-medium text-fg-secondary">${chip}</span>`
		);
	const repeat = row.recurring
		? icon("repeat", "text-base text-fg-muted")
		: "";
	const flash = flashNewRows && row.isNew ? "animate-row-flash" : "";
	return `
		<li class="flex min-h-[52px] items-stretch border-t border-line ${flash}">
			${parts.checkbox ?? ""}
			<span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 py-2 text-[15px]"><span class="flex items-center gap-1.5 ${parts.isDimmed ? "text-fg-muted" : ""}">${row.description}${repeat}</span>${chips.length > 0 ? `<span class="flex gap-1">${chips.join("")}</span>` : ""}</span>
			<span class="flex shrink-0 flex-col justify-center pl-3 text-right leading-tight tabular-nums"><span class="text-[15px] font-medium">${parts.amount}</span>${parts.own ? `<span class="text-[13px] text-brand">${parts.own}</span>` : ""}</span>
		</li>`;
}

function renderAna(state: LedgerState, totals: LedgerTotals): string {
	const month = currentMonth(state);
	const shared = month.expenses
		.filter(section => section.shared)
		.flatMap(section =>
			section.rows.map(row => ({
				description: row.description,
				detail: section.name,
				amount: row.amount - ownShare(row, section, state.sharePercent)
			}))
		);
	const owed = month.income.flatMap(section =>
		section.rows
			.filter(row => row.owedByAna)
			.map(row => ({
				description: row.description,
				detail: [section.name, row.installment?.toLowerCase()]
					.filter(Boolean)
					.join(" · "),
				amount: row.amount
			}))
	);
	return `
		<button type="button" data-action="view" data-value="month" class="${GHOST_PILL} -ml-3.5">${icon("arrow_back", "text-base")}Volver a ${month.name.toLowerCase()}</button>
		<div class="mt-4 mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
			<div>
				<p class="text-[13px] font-medium text-fg-muted">${month.name} ${month.year}</p>
				<h2 class="mt-2 font-display text-[56px] leading-[0.95] font-semibold tracking-[-0.04em] lg:text-[72px]">Ana</h2>
			</div>
			<div class="md:text-right">
				<p class="text-[13px] font-medium text-fg-muted">Total del mes</p>
				<p class="mt-2 font-display text-[48px] leading-[0.95] font-semibold tracking-[-0.05em] tabular-nums lg:text-[64px]">${money(totals.anaTotal)}</p>
				<p class="mt-2.5 text-[13px] text-fg-secondary">Su parte de lo compartido y lo que me debe.</p>
			</div>
		</div>
		<div class="grid overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-line-strong lg:grid-cols-2">
			${renderAnaGroup("Compartido", "Su parte de cada gasto, que paga directamente.", shared, "")}
			${renderAnaGroup("Me debe", "Deudas y cuotas a su nombre.", owed, "max-lg:border-t lg:border-l border-line")}
		</div>`;
}

function renderAnaGroup(
	title: string,
	hint: string,
	lines: { description: string; detail: string; amount: number }[],
	divider: string
): string {
	const rows = lines.map(
		line =>
			`<li class="flex min-h-14 items-center justify-between gap-3 border-t border-line py-2 text-[15px]"><span>${line.description}<span class="block text-[13px] text-fg-muted">${line.detail}</span></span><span class="font-medium tabular-nums">${money(line.amount)}</span></li>`
	);
	return `
		<section class="flex flex-col p-5 lg:p-8 ${divider}" aria-label="${title}">
			<h3 class="font-display text-[22px] font-semibold tracking-[-0.02em]">${title}</h3>
			<p class="mt-1 mb-4 text-[13px] text-fg-muted">${hint}</p>
			<ul class="mb-3 border-b border-line">${rows.join("")}</ul>
			<div class="mt-auto flex items-center justify-between rounded-[14px] bg-tint px-4.5 py-3.5 text-[15px] font-semibold"><span>Subtotal</span><strong class="font-display text-[22px] font-semibold tabular-nums">${money(sum(lines.map(line => line.amount)))}</strong></div>
		</section>`;
}
