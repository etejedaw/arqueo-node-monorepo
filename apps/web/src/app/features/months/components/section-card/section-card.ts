import { CdkDragHandle } from "@angular/cdk/drag-drop";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	output,
	viewChild
} from "@angular/core";
import { NgpTooltipTrigger } from "ng-primitives/tooltip";

import { type Transaction } from "../../../../core/models";
import {
	UiActionMenu,
	type UiActionMenuItem,
	UiTooltip
} from "../../../../shared/ui";
import { formatPercentOfIncome } from "../../../../shared/utils/money";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { debtorLabel, restLabel } from "../../contact-label";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type SectionCard as SectionCardData } from "../../month-view.model";
import { TransactionLine } from "../transaction-line/transaction-line";
import {
	type SectionCardAction,
	type SectionMove,
	type SectionMoveControl,
	type SectionMoveRequest
} from "./section-card.model";

const FULL_SHARE_PERCENT = 100;

const HANDLE_HINT = "Arrastra o usa las flechas arriba y abajo";

const MARK_ALL_PAID_ACTION: UiActionMenuItem = {
	id: "markAllPaid",
	label: "Marcar todos como pagados",
	icon: "done_all"
};
const EDIT_ACTION: UiActionMenuItem = {
	id: "edit",
	label: "Editar sección",
	icon: "edit"
};
const DELETE_ACTION: UiActionMenuItem = {
	id: "delete",
	label: "Eliminar sección",
	icon: "delete",
	tone: "danger",
	separated: true
};

@Component({
	selector: "app-section-card",
	imports: [
		CdkDragHandle,
		MoneyPipe,
		NgpTooltipTrigger,
		TransactionLine,
		UiActionMenu,
		UiTooltip
	],
	template: `
		<article [attr.aria-labelledby]="headingId()">
			<header #header class="pb-2.5">
				<div class="flex items-center gap-1.5">
					@if (isMovable()) {
						<button
							#handle
							cdkDragHandle
							type="button"
							aria-keyshortcuts="ArrowUp ArrowDown"
							class="-mr-1.5 -ml-[11px] inline-flex h-[32px] w-[44px] flex-none cursor-grab items-center justify-center rounded-full text-fg-muted transition hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:-mr-[calc(0.375rem+2px)] lg:-ml-[42px] tap:h-[44px]"
							[attr.aria-label]="'Mover ' + card().section.name"
							[attr.aria-description]="handleHint"
							(keydown.arrowup)="onHandleKey($event, 'moveUp')"
							(keydown.arrowdown)="
								onHandleKey($event, 'moveDown')
							"
						>
							<span
								aria-hidden="true"
								class="material-icons !text-xl"
								>drag_indicator</span
							>
						</button>
					}
					<div
						class="relative flex min-h-[32px] min-w-0 flex-1 items-center pl-6 tap:min-h-[44px]"
					>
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
									><span aria-hidden="true">· </span
									>{{ percent
									}}<span class="sr-only">
										de las entradas</span
									></span
								>
							}
						</div>
						<button
							type="button"
							class="absolute inset-0 flex items-center rounded-lg text-fg-muted transition hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
							[attr.aria-label]="
								(collapsed() ? 'Expandir ' : 'Contraer ') +
								card().section.name
							"
							[attr.aria-expanded]="!collapsed()"
							[attr.aria-controls]="entriesId()"
							(click)="collapseToggled.emit()"
						>
							<span
								aria-hidden="true"
								class="material-icons !text-xl motion-safe:transition-transform"
								[class.-rotate-90]="collapsed()"
								>expand_more</span
							>
						</button>
					</div>
					@if (notifyLabel(); as label) {
						<span
							role="img"
							class="inline-flex flex-none text-fg-muted"
							[attr.aria-label]="label"
							[ngpTooltipTrigger]="notifyTooltip"
							[ngpTooltipTriggerOffset]="6"
						>
							<span
								aria-hidden="true"
								class="material-icons !text-lg"
								>mail</span
							>
						</span>
						<ng-template #notifyTooltip>
							<ui-tooltip>{{ label }}</ui-tooltip>
						</ng-template>
					}
					@if (editable()) {
						<ui-action-menu
							[label]="'Acciones de ' + card().section.name"
							[heading]="card().section.name"
							[items]="actions()"
							(selected)="onAction($event)"
						/>
					}
					<span
						class="flex-none text-right text-compact font-medium tabular-nums whitespace-nowrap"
						[class.text-fg-secondary]="countsInTotal()"
						[class.text-fg-muted]="!countsInTotal()"
						>{{
							(isShared()
								? card().summary.myShare
								: card().summary.total
							) | money
						}}</span
					>
				</div>
				@if (details().length > 0 || showsTotal()) {
					<div
						class="flex items-baseline gap-2 pl-6 text-fg-muted"
						[class.max-lg:pl-[54px]]="isMovable()"
					>
						<p
							class="m-0 flex min-w-0 flex-1 flex-wrap gap-x-1 text-compact leading-snug"
						>
							@for (detail of details(); track $index) {
								@if (!$first) {
									<span aria-hidden="true">·</span>
								}
								<span>{{ detail }}</span>
							}
						</p>
						@if (showsTotal()) {
							<span
								class="flex-none text-caption whitespace-nowrap tabular-nums"
								>de {{ card().summary.total | money }}</span
							>
						}
					</div>
				}
			</header>
			<div [id]="entriesId()" [hidden]="collapsed()">
				@if (card().rows.length > 0) {
					<ul class="m-0 list-none p-0">
						@for (row of card().rows; track row.id) {
							<li>
								<app-transaction-line
									[row]="row"
									[contactNames]="card().contactNames"
									[payable]="isExpense()"
									[sectionDebtorId]="sectionDebtorId()"
									[autoPaid]="isAutoPaid()"
									[paid]="paid().isPaid(row)"
									[saving]="paid().isSaving(row)"
									[editable]="editable()"
									(paidChange)="paid().toggle(row, $event)"
									(opened)="rowOpened.emit(row)"
								/>
							</li>
						}
					</ul>
				}
				@if (editable()) {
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
				} @else if (card().rows.length === 0) {
					<p
						class="m-0 border-t border-line py-3 text-compact text-fg-muted"
					>
						Sin asientos.
					</p>
				}
			</div>
		</article>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SectionCard {
	readonly card = input.required<SectionCardData>();
	readonly paid = input.required<PaidToggle>();
	readonly collapsed = input(false);
	readonly editable = input(true);
	readonly canMoveUp = input(false);
	readonly canMoveDown = input(false);
	readonly rowOpened = output<Transaction>();
	readonly rowAdded = output<void>();
	readonly action = output<SectionCardAction>();
	readonly collapseToggled = output<void>();
	readonly moveRequested = output<SectionMoveRequest>();

	private readonly header =
		viewChild.required<ElementRef<HTMLElement>>("header");
	private readonly handle =
		viewChild<ElementRef<HTMLButtonElement>>("handle");
	private readonly menu = viewChild(UiActionMenu);

	protected readonly handleHint = HANDLE_HINT;
	protected readonly isMovable = computed(
		() => this.editable() && (this.canMoveUp() || this.canMoveDown())
	);
	private readonly payActions = computed<readonly UiActionMenuItem[]>(() => {
		const { rows } = this.card();
		const paid = this.paid();
		if (
			!this.isExpense() ||
			this.isAutoPaid() ||
			rows.every(row => paid.isPaid(row))
		) {
			return [];
		}
		return [
			{
				...MARK_ALL_PAID_ACTION,
				disabled: rows.some(row => paid.isSaving(row))
			}
		];
	});
	protected readonly actions = computed<readonly UiActionMenuItem[]>(() => [
		...this.payActions(),
		...(this.isMovable()
			? [
					EDIT_ACTION,
					{
						id: "moveUp",
						label: "Subir",
						icon: "arrow_upward",
						disabled: !this.canMoveUp()
					},
					{
						id: "moveDown",
						label: "Bajar",
						icon: "arrow_downward",
						disabled: !this.canMoveDown()
					},
					DELETE_ACTION
				]
			: [EDIT_ACTION, DELETE_ACTION])
	]);

	protected readonly headingId = computed(
		() => `section-${this.card().section.id}`
	);
	protected readonly entriesId = computed(
		() => `${this.headingId()}-entries`
	);
	protected readonly countsInTotal = computed(
		() => this.card().section.countsInTotal
	);
	protected readonly isExpense = computed(
		() => this.card().section.type === "expense"
	);
	protected readonly isAutoPaid = computed(
		() => this.isExpense() && this.card().section.autoPaid
	);
	protected readonly percent = computed(() => {
		const percent = this.card().summary.percentOfIncome;
		return percent === null || !this.isExpense()
			? null
			: formatPercentOfIncome(percent);
	});
	protected readonly isShared = computed(
		() => this.card().summary.myShare !== this.card().summary.total
	);
	protected readonly showsTotal = computed(
		() => this.isExpense() && this.isShared()
	);
	protected readonly shareChip = computed(() => {
		const { shareValue } = this.card().section;
		return shareValue === FULL_SHARE_PERCENT
			? null
			: `Mi parte ${shareValue}%`;
	});

	protected readonly sectionDebtorId = computed(() =>
		this.isExpense() ? null : this.card().section.defaultContactId
	);

	private readonly debtorChip = computed(() => {
		const debtorId = this.sectionDebtorId();
		return debtorId
			? debtorLabel(this.card().contactNames, debtorId)
			: null;
	});

	protected readonly restChip = computed(() => {
		const { section, contactNames } = this.card();
		return section.defaultContactId
			? restLabel(contactNames, section.defaultContactId)
			: null;
	});

	protected readonly notifyLabel = computed(() => {
		const { section, contactNames } = this.card();
		if (!section.notifyContact || !section.defaultContactId) {
			return null;
		}
		const name = contactNames.get(section.defaultContactId);
		return `Avisa los cambios por correo a ${name ?? "su contacto"}`;
	});

	private readonly paidLabel = computed(() => {
		if (this.isAutoPaid()) {
			return "Pago automático";
		}
		const { paidCount, rowCount } = this.card().summary;
		if (!this.isExpense() || rowCount === 0) {
			return null;
		}
		return `${paidCount} de ${rowCount} ${rowCount === 1 ? "pagado" : "pagados"}`;
	});

	protected readonly details = computed(() =>
		[
			this.paidLabel(),
			this.isExpense() ? this.shareChip() : null,
			this.isExpense() ? this.restChip() : null,
			this.debtorChip(),
			this.countsInTotal() ? null : "No suma al total"
		].filter(detail => detail !== null)
	);

	protected onAction(id: string) {
		if (id === "edit" || id === "delete") {
			this.action.emit(id);
		} else if (id === MARK_ALL_PAID_ACTION.id) {
			const { section, rows } = this.card();
			this.paid().markSectionPaid(section.id, rows);
		} else if (id === "moveUp" || id === "moveDown") {
			this.requestMove(id, "menu");
		}
	}

	protected onHandleKey(event: Event, move: SectionMove) {
		event.preventDefault();
		this.requestMove(move, "handle");
	}

	focusMoveControl(control: SectionMoveControl) {
		if (control === "handle") {
			this.handle()?.nativeElement.focus({ preventScroll: true });
		} else {
			this.menu()?.focusTrigger();
		}
		this.header().nativeElement.scrollIntoView({ block: "nearest" });
	}

	private requestMove(move: SectionMove, control: SectionMoveControl) {
		if (move === "moveUp" ? this.canMoveUp() : this.canMoveDown()) {
			this.moveRequested.emit({ move, control });
		}
	}
}
