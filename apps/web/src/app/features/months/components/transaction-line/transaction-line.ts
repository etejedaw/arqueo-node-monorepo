import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type Transaction } from "../../../../core/models";
import { UiCheckbox } from "../../../../shared/ui";
import { formatItemDate } from "../../../../shared/utils/item-date-pipe";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { injectPrivateMoney } from "../../../../shared/utils/private-money";
import { incomeRestLabel, restLabel } from "../../contact-label";
import { passesRestToAnother } from "../../income-debt";
import { type ContactNames } from "../../month-view.model";
import { type LineChip, type LineMark } from "./transaction-line.model";

function spoken({
	label,
	spokenLabel
}: Pick<LineChip, "label" | "spokenLabel">): string {
	return spokenLabel ?? label.charAt(0).toLowerCase() + label.slice(1);
}

@Component({
	selector: "app-transaction-line",
	imports: [MoneyPipe, UiCheckbox],
	template: `
		<div class="flex min-h-[52px] items-stretch border-t border-line">
			@if (payable() && !autoPaid()) {
				<ui-checkbox
					class="-ml-[11px] flex w-[44px] flex-none items-center justify-center"
					[ariaLabel]="'Pagado: ' + row().description"
					[checked]="paid()"
					[busy]="saving()"
					[disabled]="!editable()"
					(checkedChange)="paidChange.emit($event)"
				/>
			}
			<div
				class="relative flex min-w-0 flex-1 transition hover:bg-surface-hover"
			>
				<button
					type="button"
					class="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
					[attr.aria-label]="openLabel()"
					(click)="opened.emit()"
				></button>
				<div
					aria-hidden="true"
					class="relative flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 select-text"
					(mousedown)="pressedAt = $event"
					(click)="openUnlessSelecting($event)"
				>
					<span
						class="flex min-w-0 flex-1 flex-col gap-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-2"
					>
						<span
							class="flex max-w-full min-w-0 items-center gap-1.5"
						>
							<span
								class="truncate text-row leading-snug"
								[class.text-fg]="!isDimmed()"
								[class.text-fg-muted]="isDimmed()"
								>{{ row().description }}</span
							>
							@for (mark of marks(); track mark.key) {
								<span
									aria-hidden="true"
									class="material-icons flex-none !text-base text-fg-muted select-none"
									[title]="mark.label"
									>{{ mark.icon }}</span
								>
							}
						</span>
						@if (chips().length > 0) {
							<span class="flex min-w-0 flex-wrap gap-1">
								@for (chip of chips(); track chip.key) {
									<span
										class="max-w-full truncate rounded-full bg-tint px-2 py-0.5 text-caption font-medium text-fg-secondary"
										>{{ chip.label }}</span
									>
								}
							</span>
						}
					</span>
					<span class="flex-none text-right leading-tight">
						<span
							class="block text-row font-medium tabular-nums whitespace-nowrap"
							>{{ shownAmount() | money }}</span
						>
						@if (showsMyShare()) {
							<span class="text-compact tabular-nums text-brand"
								>mía {{ row().myShare | money }}</span
							>
						}
					</span>
				</div>
			</div>
		</div>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransactionLine {
	private readonly money = injectPrivateMoney();

	readonly row = input.required<Transaction>();
	readonly paid = input.required<boolean>();
	readonly saving = input(false);
	readonly editable = input(true);
	readonly payable = input(true);
	readonly autoPaid = input(false);
	readonly sectionDebtorId = input<string | null>(null);
	readonly contactNames = input<ContactNames>(new Map());
	readonly paidChange = output<boolean>();
	readonly opened = output<void>();

	protected pressedAt: MouseEvent | null = null;

	protected readonly isDimmed = computed(
		() => this.paid() && !this.autoPaid()
	);

	protected readonly isShared = computed(
		() => this.row().myShare !== this.row().amount
	);

	private readonly debtorId = computed(
		() => this.row().contactId ?? this.sectionDebtorId()
	);

	private readonly isOwedIncome = computed(
		() => !this.payable() && this.debtorId() !== null
	);

	protected readonly shownAmount = computed(() => {
		const { amount, myShare, splitContactId } = this.row();
		return this.isOwedIncome() &&
			!passesRestToAnother(this.debtorId(), splitContactId)
			? myShare
			: amount;
	});

	protected readonly showsMyShare = computed(
		() => this.isShared() && !this.isOwedIncome()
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
					: incomeRestLabel(
							names,
							splitContactId,
							this.money.format(amount - myShare)
						)
			});
		}
		if (debtor) {
			const paidBack = this.money.format(debtor.amount);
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
		const parts = [
			`Ver ${row.description}`,
			this.money.formatSpoken(this.shownAmount())
		];
		if (this.showsMyShare()) {
			parts.push(`mía ${this.money.formatSpoken(row.myShare)}`);
		}
		parts.push(...[...this.marks(), ...this.chips()].map(spoken));
		return parts.join(", ");
	});

	protected readonly marks = computed(() => {
		const { series, notes } = this.row();
		const marks: LineMark[] = [];
		if (series?.kind === "recurring" && !series.endedAt) {
			marks.push({ key: "recurring", icon: "repeat", label: "Cada mes" });
		}
		if (notes) {
			marks.push({ key: "notes", icon: "sticky_note_2", label: "Nota" });
		}
		return marks;
	});

	protected readonly chips = computed(() => {
		const row = this.row();
		const chips: LineChip[] = [];
		if (row.date) {
			chips.push({ key: "date", label: formatItemDate(row.date) });
		}
		if (row.installment) {
			chips.push({
				key: "installment",
				label: `Cuota ${row.installment.number} de ${row.installment.total}`
			});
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
		return chips;
	});

	protected openUnlessSelecting({ clientX, clientY }: MouseEvent) {
		const hasMoved =
			clientX !== this.pressedAt?.clientX ||
			clientY !== this.pressedAt.clientY;
		const hasSelection = getSelection()?.isCollapsed === false;
		if (!hasMoved || !hasSelection) {
			this.opened.emit();
		}
	}
}
