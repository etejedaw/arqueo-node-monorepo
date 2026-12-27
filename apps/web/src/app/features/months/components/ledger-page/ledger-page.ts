import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type SectionType, type Transaction } from "../../../../core/models";
import { UiButton } from "../../../../shared/ui";
import {
	MoneyPipe,
	SignedMoneyPipe
} from "../../../../shared/utils/money.pipe";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type MonthColumn } from "../../month-view.model";
import { SectionCard } from "../section-card/section-card";
import { type LedgerSectionAction } from "./ledger-page.model";

const PAGE_COPY = {
	income: {
		heading: "Entradas",
		side: "Deber",
		total: "Total entradas",
		empty: "Todavía no hay secciones de ingreso.",
		add: "Nueva sección de ingreso"
	},
	expense: {
		heading: "Salidas",
		side: "Haber",
		total: "Total salidas",
		empty: "Todavía no hay secciones de egreso.",
		add: "Nueva sección de egreso"
	}
} as const satisfies Record<SectionType, Record<string, string>>;

@Component({
	selector: "app-ledger-page",
	imports: [MoneyPipe, SectionCard, SignedMoneyPipe, UiButton],
	template: `
		<section
			class="flex h-full flex-col gap-8 px-5 pt-6 pb-5 lg:gap-[34px] lg:px-12 lg:pt-11 lg:pb-10"
			[attr.aria-labelledby]="headingId()"
		>
			<div class="flex items-center gap-2.5">
				<h2
					class="m-0 font-display text-[28px] leading-none font-semibold tracking-[-0.02em]"
					[id]="headingId()"
				>
					{{ copy().heading }}
				</h2>
				<span
					class="inline-flex min-h-[24px] items-center rounded-full bg-tint px-2.5 text-compact font-medium text-fg-secondary"
					>{{ copy().side }}</span
				>
			</div>

			@for (card of column().cards; track card.section.id) {
				<app-section-card
					[card]="card"
					[paid]="paid()"
					(rowOpened)="rowOpened.emit($event)"
					(rowAdded)="rowAdded.emit(card.section.id)"
					(action)="sectionAction.emit({ card, action: $event })"
				/>
			} @empty {
				<div
					class="flex flex-col items-start gap-2 rounded-[14px] border border-dashed border-line-hover px-5 py-6"
				>
					<p class="m-0 text-compact text-fg-secondary">
						{{ copy().empty }}
					</p>
					<button
						uiButton
						variant="secondary"
						size="sm"
						type="button"
						(click)="sectionAdded.emit(column().type)"
					>
						<span
							aria-hidden="true"
							class="material-icons text-base"
							>add</span
						>
						{{ copy().add }}
					</button>
				</div>
			}

			@let shownBalance = balance();
			<dl
				class="m-0 mt-auto grid gap-2.5"
				[class.grid-cols-2]="shownBalance !== null"
			>
				<div
					class="flex rounded-[14px] bg-tint px-5 py-[18px]"
					[class]="
						shownBalance === null
							? 'items-center justify-between gap-3'
							: 'flex-col items-start gap-1.5'
					"
				>
					<dt
						[class]="
							shownBalance === null
								? 'font-semibold'
								: 'text-compact font-medium text-fg-muted'
						"
					>
						{{ copy().total }}
					</dt>
					<dd
						class="m-0 font-display text-[24px] leading-tight font-semibold tabular-nums"
						[class.text-income]="column().type === 'income'"
						[class.text-expense]="column().type === 'expense'"
					>
						{{ total() | signedMoney: column().type }}
					</dd>
				</div>
				@if (shownBalance !== null) {
					<div
						class="flex flex-col items-start gap-1.5 rounded-[14px] bg-primary px-5 py-[18px] text-on-primary"
					>
						<dt class="text-compact font-medium text-on-primary/80">
							Saldo
						</dt>
						<dd
							class="m-0 font-display text-[24px] leading-tight font-semibold tabular-nums"
						>
							{{ shownBalance | money }}
						</dd>
					</div>
				}
			</dl>
		</section>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class LedgerPage {
	readonly column = input.required<MonthColumn>();
	readonly total = input.required<number>();
	readonly balance = input<number | null>(null);
	readonly paid = input.required<PaidToggle>();
	readonly rowOpened = output<Transaction>();
	readonly rowAdded = output<string>();
	readonly sectionAction = output<LedgerSectionAction>();
	readonly sectionAdded = output<SectionType>();

	protected readonly copy = computed(() => PAGE_COPY[this.column().type]);
	protected readonly headingId = computed(
		() => `${this.column().type}-heading`
	);
}
