import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type Transaction } from "../../../../core/models";
import { UiCheckbox } from "../../../../shared/ui";
import { formatMoney } from "../../../../shared/utils/money";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { incomeRestLabel, restLabel } from "../../contact-label";
import { type ContactNames } from "../../month-view.model";
import { type LineChip } from "./transaction-line.model";

function spoken({ label, spokenLabel }: LineChip): string {
	return spokenLabel ?? label.charAt(0).toLowerCase() + label.slice(1);
}

@Component({
	selector: "app-transaction-line",
	imports: [MoneyPipe, UiCheckbox],
	template: `
		<div class="flex min-h-[52px] items-stretch border-t border-line">
			@if (payable()) {
				<ui-checkbox
					class="-ml-[11px] flex w-[44px] flex-none items-center justify-center"
					[ariaLabel]="'Pagado: ' + row().description"
					[checked]="paid()"
					[busy]="saving()"
					(checkedChange)="paidChange.emit($event)"
				/>
			}
			<button
				type="button"
				class="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2 text-left transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
				[attr.aria-label]="openLabel()"
				(click)="opened.emit()"
			>
				<span
					class="flex min-w-0 flex-1 flex-col gap-0.5 lg:flex-row lg:items-baseline lg:gap-1.5"
				>
					<span
						class="truncate text-row leading-snug"
						[class.text-fg]="!paid()"
						[class.text-fg-muted]="paid()"
						>{{ row().description }}</span
					>
					@if (chips().length > 0) {
						<span
							class="flex min-w-0 flex-wrap gap-x-1 text-compact leading-snug text-fg-muted"
						>
							@for (chip of chips(); track chip.key) {
								<span
									aria-hidden="true"
									[class]="$first ? 'hidden lg:inline' : ''"
									>·</span
								>
								<span class="truncate">{{ chip.label }}</span>
							}
						</span>
					}
				</span>
				<span class="flex-none text-right leading-tight">
					<span
						class="block text-row font-medium tabular-nums whitespace-nowrap"
						>{{ row().amount | money }}</span
					>
					@if (isShared()) {
						<span class="text-compact tabular-nums text-brand"
							>mía {{ row().myShare | money }}</span
						>
					}
				</span>
			</button>
		</div>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransactionLine {
	readonly row = input.required<Transaction>();
	readonly paid = input.required<boolean>();
	readonly saving = input(false);
	readonly payable = input(true);
	readonly contactNames = input<ContactNames>(new Map());
	readonly paidChange = output<boolean>();
	readonly opened = output<void>();

	protected readonly isShared = computed(
		() => this.row().myShare !== this.row().amount
	);

	private readonly contactChips = computed(() => {
		const { amount, myShare, contactId, splitContactId, debtor } =
			this.row();
		const names = this.contactNames();
		const chips: LineChip[] = [];
		if (contactId) {
			const name = names.get(contactId);
			chips.push({
				key: "contact",
				label: name ?? "Con contacto",
				spokenLabel: name ? `contacto ${name}` : undefined
			});
		}
		if (splitContactId && (this.payable() || this.isShared())) {
			chips.push({
				key: "rest",
				label: this.payable()
					? restLabel(names, splitContactId)
					: incomeRestLabel(names, splitContactId, amount - myShare)
			});
		}
		if (debtor) {
			const paidBack = formatMoney(debtor.amount);
			const name = names.get(debtor.contactId);
			chips.push({
				key: "debtor",
				label: name
					? `${name} devuelve ${paidBack}`
					: `Te devuelven ${paidBack}`,
				spokenLabel: name ? `${name} devuelve ${paidBack}` : undefined
			});
		}
		return chips;
	});

	protected readonly openLabel = computed(() => {
		const row = this.row();
		const parts = [`Editar ${row.description}`, formatMoney(row.amount)];
		if (this.isShared()) {
			parts.push(`mía ${formatMoney(row.myShare)}`);
		}
		parts.push(...this.chips().map(spoken));
		return parts.join(", ");
	});

	protected readonly chips = computed(() => {
		const row = this.row();
		const chips: LineChip[] = [];
		if (row.installment) {
			chips.push({
				key: "installment",
				label: `Cuota ${row.installment.number} de ${row.installment.total}`
			});
		} else if (row.series?.kind === "recurring" && !row.series.endedAt) {
			chips.push({ key: "recurring", label: "Cada mes" });
		}
		chips.push(...this.contactChips());
		if (row.items.length > 0) {
			chips.push({
				key: "items",
				label:
					row.items.length === 1
						? "1 ítem"
						: `${row.items.length} ítems`
			});
		}
		if (row.notes) {
			chips.push({
				key: "notes",
				label: "Nota"
			});
		}
		return chips;
	});
}
