import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";
import { RouterLink } from "@angular/router";

import { type MonthRef, type MonthSummary } from "../../../../core/models";
import { UiButton, UiSkeleton } from "../../../../shared/ui";
import {
	MoneyPipe,
	SignedMoneyPipe
} from "../../../../shared/utils/money.pipe";
import {
	monthContactsPath,
	monthName
} from "../../../../shared/utils/month-calendar";

const PILL_CLASS =
	"inline-flex min-h-[26px] items-center rounded-full px-2.5 text-compact font-medium tabular-nums whitespace-nowrap";

@Component({
	selector: "app-month-hero",
	imports: [MoneyPipe, RouterLink, SignedMoneyPipe, UiButton, UiSkeleton],
	template: `
		<section
			aria-labelledby="month-title"
			class="flex flex-col gap-5 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between lg:gap-8"
		>
			<div class="flex min-w-0 flex-col gap-3.5">
				<ng-content />
				<h1
					id="month-title"
					class="m-0 font-display text-[46px] leading-[0.95] font-semibold tracking-[-0.05em] md:text-[64px] lg:text-[88px] lg:leading-[0.9]"
				>
					{{ name() }}
					<span class="font-medium text-fg-muted tabular-nums">{{
						month().year
					}}</span>
				</h1>
			</div>
			@if (summary(); as summary) {
				<div
					role="group"
					aria-labelledby="month-balance-label"
					class="flex flex-col gap-3 rounded-[24px] border border-line-hover bg-surface p-5 lg:items-end lg:gap-3.5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
				>
					<p
						id="month-balance-label"
						class="m-0 text-compact font-medium text-fg-muted"
					>
						Saldo del mes
					</p>
					<p
						class="m-0 font-display text-[52px] leading-[0.9] font-semibold tracking-[-0.045em] tabular-nums lg:text-[64px] lg:tracking-[-0.04em]"
						[class.text-fg]="summary.balance >= 0"
						[class.text-expense]="summary.balance < 0"
					>
						{{ summary.balance | money }}
					</p>
					<ul
						class="m-0 flex list-none flex-wrap gap-1.5 p-0 lg:justify-end lg:gap-2"
					>
						<li
							[class]="
								pillClass + ' bg-income-subtle text-income'
							"
						>
							{{
								summary.income | signedMoney: "income"
							}}
							entradas
						</li>
						<li
							[class]="
								pillClass + ' bg-expense-subtle text-expense'
							"
						>
							{{ summary.expenses | signedMoney: "expense" }}
							salidas
						</li>
						@if (summary.pendingExpenses !== 0) {
							<li
								[class]="
									pillClass +
									' bg-warning-subtle text-warning'
								"
							>
								{{ summary.pendingExpenses | money }} por pagar
							</li>
						} @else {
							<li
								[class]="
									pillClass + ' bg-tint text-fg-secondary'
								"
							>
								Nada por pagar
							</li>
						}
					</ul>
				</div>
			} @else if (loading()) {
				<div
					aria-hidden="true"
					class="flex flex-col gap-3 rounded-[24px] border border-line-hover bg-surface p-5 lg:items-end lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
				>
					<ui-skeleton variant="text" class="w-24" />
					<ui-skeleton class="h-[52px] w-60 max-w-full lg:h-[58px]" />
					<div class="flex gap-2">
						<ui-skeleton class="h-[26px] w-28 rounded-full" />
						<ui-skeleton class="h-[26px] w-28 rounded-full" />
						<ui-skeleton class="h-[26px] w-28 rounded-full" />
					</div>
				</div>
			}
		</section>

		@if (summary()) {
			<div
				class="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:mt-6"
			>
				<a
					class="inline-flex min-h-[44px] items-center gap-1.5 text-compact font-medium text-fg-secondary transition hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
					[routerLink]="contactsPath()"
				>
					<span aria-hidden="true" class="material-icons !text-base"
						>group</span
					>
					Resumen por contacto
					<span aria-hidden="true" class="material-icons !text-base"
						>arrow_forward</span
					>
				</a>
				<div class="flex flex-wrap gap-2.5">
					@if (canAddRows()) {
						<button
							uiButton
							type="button"
							class="max-sm:!hidden"
							(click)="rowAdded.emit()"
						>
							<span
								aria-hidden="true"
								class="material-icons text-lg"
								>add</span
							>
							Agregar asiento
						</button>
					}
					<button
						uiButton
						variant="secondary"
						type="button"
						(click)="sectionAdded.emit()"
					>
						Nueva sección
					</button>
				</div>
			</div>
		}
	`,
	host: { class: "block pt-2 pb-6 lg:pt-4 lg:pb-8" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthHero {
	readonly month = input.required<MonthRef>();
	readonly summary = input<MonthSummary | null>(null);
	readonly loading = input(false);
	readonly canAddRows = input(true);
	readonly rowAdded = output<void>();
	readonly sectionAdded = output<void>();

	protected readonly pillClass = PILL_CLASS;

	protected readonly name = computed(() => {
		const name = monthName(this.month());
		return name.charAt(0).toUpperCase() + name.slice(1);
	});
	protected readonly contactsPath = computed(() =>
		monthContactsPath(this.month())
	);
}
