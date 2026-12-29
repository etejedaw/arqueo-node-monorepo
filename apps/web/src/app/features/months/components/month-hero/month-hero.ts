import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	output,
	viewChild
} from "@angular/core";
import { RouterLink } from "@angular/router";

import {
	type MonthRef,
	type MonthSummary,
	type Period
} from "../../../../core/models";
import {
	UiActionMenu,
	type UiActionMenuItem,
	UiButton,
	UiSkeleton
} from "../../../../shared/ui";
import { formatPercentOfIncome } from "../../../../shared/utils/money";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import {
	includesMonth,
	monthContactsPath,
	monthLabel,
	monthName
} from "../../../../shared/utils/month-calendar";
import { isClosedMonth } from "../../closed-month";
import { MonthSteps } from "../month-steps/month-steps";

const OPEN_MONTH_ACTIONS: readonly UiActionMenuItem[] = [
	{ id: "close", label: "Cerrar mes", icon: "lock" },
	{
		id: "delete",
		label: "Eliminar mes",
		icon: "delete",
		tone: "danger",
		separated: true
	}
];
const CLOSED_MONTH_ACTIONS: readonly UiActionMenuItem[] = [
	{ id: "reopen", label: "Abrir mes", icon: "lock_open" }
];

const FIGURE_CLASS =
	"flex items-baseline justify-between gap-4 border-line-hover py-2 not-first:border-t";

@Component({
	selector: "app-month-hero",
	imports: [
		MoneyPipe,
		MonthSteps,
		RouterLink,
		UiActionMenu,
		UiButton,
		UiSkeleton
	],
	template: `
		<div
			class="flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between md:gap-5"
		>
			<app-month-steps [periods]="periods()" [current]="month()">
				<h1
					#title
					tabindex="-1"
					class="m-0 text-center font-display focus:outline-none text-[28px] leading-none font-semibold tracking-[-0.03em] md:text-[32px]"
				>
					{{ name() }}
					<span class="font-medium text-fg-muted tabular-nums">{{
						month().year
					}}</span>
				</h1>
			</app-month-steps>
			@if (summary()) {
				<div class="flex items-center justify-between gap-2">
					@if (isClosed()) {
						<span
							class="inline-flex h-[26px] flex-none items-center gap-1 rounded-full bg-tint px-2.5 text-xs font-medium text-fg-secondary"
						>
							<span
								aria-hidden="true"
								class="material-icons !text-sm"
								>lock</span
							>Cerrado
						</span>
					}
					<a
						uiButton
						variant="secondary"
						size="sm"
						[routerLink]="contactsPath()"
					>
						<span aria-hidden="true" class="material-icons text-lg"
							>group</span
						>
						Resumen por contacto
					</a>
					@if (exists()) {
						<ui-action-menu
							[label]="'Acciones de ' + label().toLowerCase()"
							[heading]="label()"
							[items]="actions()"
							(selected)="onAction($event)"
						/>
					}
				</div>
			}
		</div>
		<ng-content />
		@if (summary(); as summary) {
			<div
				role="group"
				aria-labelledby="month-balance-label"
				class="mt-6 flex flex-col gap-4 lg:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10"
			>
				<div>
					<p
						id="month-balance-label"
						class="m-0 text-compact font-medium text-fg-muted"
					>
						Saldo del mes
					</p>
					<p
						class="m-0 mt-2.5 font-display text-[clamp(40px,14vw,54px)] leading-[0.95] font-semibold tracking-[-0.05em] whitespace-nowrap tabular-nums md:text-[64px] lg:text-[88px]"
						[class.text-fg]="summary.balance >= 0"
						[class.text-expense]="summary.balance < 0"
					>
						{{ summary.balance | money }}
					</p>
					@if (balancePercent(); as percent) {
						<p
							class="m-0 mt-2.5 text-compact text-fg-muted tabular-nums"
						>
							{{ percent }} de las entradas
						</p>
					}
				</div>
				<dl class="m-0 lg:w-[290px] lg:flex-none">
					<div [class]="figureClass">
						<dt class="text-fg-secondary">Entradas</dt>
						<dd
							class="m-0 font-semibold tabular-nums"
							[class.text-income]="summary.income >= 0"
							[class.text-expense]="summary.income < 0"
						>
							{{ summary.income | money }}
						</dd>
					</div>
					<div [class]="figureClass">
						<dt class="text-fg-secondary">Salidas</dt>
						<dd class="m-0 font-semibold text-expense tabular-nums">
							{{ summary.expenses | money }}
						</dd>
					</div>
					<div [class]="figureClass">
						<dt class="text-fg-secondary">Por pagar</dt>
						@if (summary.pendingExpenses !== 0) {
							<dd
								class="m-0 font-semibold text-warning tabular-nums"
							>
								{{ summary.pendingExpenses | money }}
							</dd>
						} @else {
							<dd class="m-0 text-fg-muted">Nada</dd>
						}
					</div>
				</dl>
			</div>
		} @else if (loading()) {
			<div
				aria-hidden="true"
				class="mt-6 flex flex-col gap-4 lg:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10"
			>
				<div>
					<ui-skeleton variant="text" class="w-24" />
					<ui-skeleton
						class="mt-2.5 h-[52px] w-72 max-w-full lg:h-[84px] lg:w-[440px]"
					/>
					<ui-skeleton variant="text" class="mt-2.5 w-36" />
				</div>
				<div class="lg:w-[290px] lg:flex-none">
					@for (figure of skeletonFigures; track figure) {
						<div [class]="figureClass">
							<ui-skeleton variant="text" class="w-16" />
							<ui-skeleton variant="text" class="w-24" />
						</div>
					}
				</div>
			</div>
		}
	`,
	host: { class: "block pt-2 pb-6 lg:pt-4 lg:pb-8" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthHero {
	readonly month = input.required<MonthRef>();
	readonly periods = input<readonly Period[]>([]);
	readonly summary = input<MonthSummary | null>(null);
	readonly loading = input(false);
	readonly deleteRequested = output<void>();
	readonly closeRequested = output<void>();
	readonly reopenRequested = output<void>();

	private readonly title =
		viewChild.required<ElementRef<HTMLHeadingElement>>("title");

	protected readonly label = computed(() => monthLabel(this.month()));
	protected readonly exists = computed(() =>
		includesMonth(this.periods(), this.month())
	);

	protected readonly isClosed = computed(() =>
		isClosedMonth(this.periods(), this.month())
	);
	protected readonly actions = computed(() =>
		this.isClosed() ? CLOSED_MONTH_ACTIONS : OPEN_MONTH_ACTIONS
	);

	protected readonly balancePercent = computed(() => {
		const percent = this.summary()?.balancePercentOfIncome ?? null;
		return percent === null ? null : formatPercentOfIncome(percent);
	});

	protected readonly figureClass = FIGURE_CLASS;
	protected readonly skeletonFigures = [0, 1, 2];

	protected readonly name = computed(() => {
		const name = monthName(this.month());
		return name.charAt(0).toUpperCase() + name.slice(1);
	});
	protected readonly contactsPath = computed(() =>
		monthContactsPath(this.month())
	);

	protected onAction(id: string) {
		if (id === "close") {
			this.closeRequested.emit();
		} else if (id === "reopen") {
			this.reopenRequested.emit();
		} else if (id === "delete") {
			this.deleteRequested.emit();
		}
	}

	focusTitle() {
		this.title().nativeElement.focus({ preventScroll: true });
	}
}
