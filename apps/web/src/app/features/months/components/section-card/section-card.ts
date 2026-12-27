import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type Transaction } from "../../../../core/models";
import { UiActionMenu, type UiActionMenuItem } from "../../../../shared/ui";
import {
	formatMoney,
	formatPercentOfIncome
} from "../../../../shared/utils/money";
import { MoneyPipe } from "../../../../shared/utils/money.pipe";
import { restLabel } from "../../contact-label";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type SectionCard as SectionCardData } from "../../month-view.model";
import { TransactionLine } from "../transaction-line/transaction-line";
import { type SectionCardAction } from "./section-card.model";

const FULL_SHARE_PERCENT = 100;

const CARD_ACTIONS: readonly UiActionMenuItem[] = [
	{ id: "edit", label: "Editar sección", icon: "edit" },
	{
		id: "delete",
		label: "Eliminar sección",
		icon: "delete",
		tone: "danger",
		separated: true
	}
];

@Component({
	selector: "app-section-card",
	imports: [MoneyPipe, TransactionLine, UiActionMenu],
	template: `
		<article [attr.aria-labelledby]="headingId()">
			<header class="flex items-start gap-2 pb-2.5">
				<div class="min-w-0 flex-1 pt-1">
					<div class="flex min-w-0 items-baseline gap-1.5">
						<h3
							class="m-0 truncate font-sans text-row leading-tight font-semibold tracking-normal"
							[id]="headingId()"
						>
							{{ card().section.name }}
						</h3>
						@if (percent(); as percent) {
							<span
								class="flex-none text-compact text-fg-muted tabular-nums"
								><span aria-hidden="true">· </span>{{ percent
								}}<span class="sr-only">
									de las entradas</span
								></span
							>
						}
					</div>
					@if (details().length > 0) {
						<p
							class="m-0 mt-1 flex flex-wrap gap-x-1 text-compact leading-snug text-fg-muted"
						>
							@for (detail of details(); track $index) {
								@if (!$first) {
									<span aria-hidden="true">·</span>
								}
								<span>{{ detail }}</span>
							}
						</p>
					}
				</div>
				<div class="pt-1 text-right leading-tight">
					<span
						class="block text-compact font-medium tabular-nums whitespace-nowrap"
						[class.text-fg-secondary]="countsInTotal()"
						[class.text-fg-muted]="!countsInTotal()"
						>{{
							(isShared()
								? card().summary.myShare
								: card().summary.total
							) | money
						}}</span
					>
					@if (isShared()) {
						<span
							class="text-caption whitespace-nowrap text-fg-muted tabular-nums"
							>de {{ card().summary.total | money }}</span
						>
					}
				</div>
				<ui-action-menu
					class="-mt-1 -mr-2"
					[label]="'Acciones de ' + card().section.name"
					[heading]="card().section.name"
					[items]="actions"
					(selected)="onAction($event)"
				/>
			</header>
			@if (card().rows.length > 0) {
				<ul class="m-0 list-none p-0">
					@for (row of card().rows; track row.id) {
						<li>
							<app-transaction-line
								[row]="row"
								[contactNames]="card().contactNames"
								[payable]="isExpense()"
								[paid]="paid().isPaid(row)"
								[saving]="paid().isSaving(row)"
								(paidChange)="paid().toggle(row, $event)"
								(opened)="rowOpened.emit(row)"
							/>
						</li>
					}
				</ul>
			}
			<button
				type="button"
				class="flex min-h-[44px] w-full items-center gap-2 border-t border-line text-compact text-fg-muted transition hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
				(click)="rowAdded.emit()"
			>
				<span aria-hidden="true" class="material-icons !text-lg"
					>add</span
				>
				Agregar asiento en {{ card().section.name }}
			</button>
		</article>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SectionCard {
	readonly card = input.required<SectionCardData>();
	readonly paid = input.required<PaidToggle>();
	readonly rowOpened = output<Transaction>();
	readonly rowAdded = output<void>();
	readonly action = output<SectionCardAction>();

	protected readonly actions = CARD_ACTIONS;

	protected readonly headingId = computed(
		() => `section-${this.card().section.id}`
	);
	protected readonly countsInTotal = computed(
		() => this.card().section.countsInTotal
	);
	protected readonly isExpense = computed(
		() => this.card().section.type === "expense"
	);
	protected readonly percent = computed(() => {
		const percent = this.card().summary.percentOfIncome;
		return percent === null ? null : formatPercentOfIncome(percent);
	});
	protected readonly isShared = computed(
		() => this.card().summary.myShare !== this.card().summary.total
	);
	protected readonly shareChip = computed(() => {
		const { shareType, shareValue } = this.card().section;
		if (shareType === "fixed") {
			return `Mi parte ${formatMoney(shareValue)}`;
		}
		return shareValue === FULL_SHARE_PERCENT
			? null
			: `Mi parte ${shareValue}%`;
	});

	protected readonly restChip = computed(() => {
		const { section, contactNames } = this.card();
		return section.defaultContactId
			? restLabel(contactNames, section.defaultContactId)
			: null;
	});

	private readonly paidLabel = computed(() => {
		const { paidCount, rowCount } = this.card().summary;
		if (!this.isExpense() || rowCount === 0) {
			return null;
		}
		return `${paidCount} de ${rowCount} ${rowCount === 1 ? "pagado" : "pagados"}`;
	});

	protected readonly details = computed(() =>
		[
			this.paidLabel(),
			this.shareChip(),
			this.restChip(),
			this.countsInTotal() ? null : "No suma al total"
		].filter(detail => detail !== null)
	);

	protected onAction(id: string) {
		if (id === "edit" || id === "delete") {
			this.action.emit(id);
		}
	}
}
