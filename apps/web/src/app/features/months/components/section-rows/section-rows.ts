import {
	CdkDrag,
	type CdkDragDrop,
	CdkDragHandle,
	CdkDragPreview,
	CdkDropList
} from "@angular/cdk/drag-drop";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	Injector,
	input,
	output,
	viewChildren
} from "@angular/core";

import { type Transaction } from "../../../../core/models";
import { UiActionMenu, type UiActionMenuItem } from "../../../../shared/ui";
import { type PaidToggle } from "../../inject-paid-toggle";
import { type SectionCard } from "../../month-view.model";
import { TransactionLine } from "../transaction-line/transaction-line";
import { type RowMove } from "./section-rows.model";

@Component({
	selector: "app-section-rows",
	imports: [
		CdkDrag,
		CdkDragHandle,
		CdkDragPreview,
		CdkDropList,
		TransactionLine,
		UiActionMenu
	],
	template: `
		<ul
			cdkDropList
			cdkDropListLockAxis="y"
			class="m-0 list-none p-0 lg:-ml-[42px] lg:pl-[42px]"
			(cdkDropListDropped)="onDropped($event)"
		>
			@for (row of card().rows; track row.id) {
				<li
					cdkDrag
					class="flex bg-surface [&.cdk-drag-placeholder]:opacity-40 motion-safe:[.cdk-drop-list-dragging_&]:transition-transform"
					[class.max-lg:pl-[38px]]="editable() && !isMovable()"
					[cdkDragDisabled]="!isMovable()"
					(cdkDragStarted)="startDrag()"
				>
					@if (isMovable()) {
						<span
							cdkDragHandle
							class="mr-[11px] -ml-[17px] flex w-[44px] flex-none cursor-grab items-center justify-center lg:-ml-[42px] lg:w-[31px] lg:pointer-coarse:w-[44px] [&>ui-action-menu>button]:!h-full [&>ui-action-menu>button]:!w-full [&>ui-action-menu>button]:!pl-[12px] [&>ui-action-menu>button]:!cursor-grab [&>ui-action-menu>button]:!text-fg-muted"
						>
							<ui-action-menu
								icon="drag_indicator"
								[label]="'Mover ' + row.description"
								[heading]="'Mover ' + row.description"
								[items]="
									$first
										? firstRowMoves
										: $last
											? lastRowMoves
											: rowMoves
								"
								(selected)="moveOneStep($index, $event)"
								(keydown.arrowup)="
									onHandleKey($event, $index, 'moveUp')
								"
								(keydown.arrowdown)="
									onHandleKey($event, $index, 'moveDown')
								"
							/>
						</span>
					}
					<app-transaction-line
						class="min-w-0 flex-1"
						[row]="row"
						[contactNames]="card().contactNames"
						[payable]="payable()"
						[sectionDebtorId]="sectionDebtorId()"
						[autoPaid]="autoPaid()"
						[paid]="paid().isPaid(row)"
						[saving]="paid().isSaving(row)"
						[editable]="editable()"
						(paidChange)="paid().toggle(row, $event)"
						(opened)="rowOpened.emit(row)"
					/>
					<ng-template cdkDragPreview
						><div>
							<div
								class="flex min-h-[44px] max-w-[260px] items-center rounded-card border border-line-hover bg-surface px-5 text-row text-fg shadow-popover"
							>
								<span class="truncate">{{
									row.description
								}}</span>
							</div>
						</div></ng-template
					>
				</li>
			}
		</ul>
	`,
	host: {
		class: "block",
		"(document:keydown.escape)": "cancelDrag()"
	},
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SectionRows {
	readonly card = input.required<SectionCard>();
	readonly paid = input.required<PaidToggle>();
	readonly payable = input(true);
	readonly autoPaid = input(false);
	readonly sectionDebtorId = input<string | null>(null);
	readonly editable = input(true);
	readonly rowOpened = output<Transaction>();
	readonly rowMoved = output<RowMove>();

	private readonly injector = inject(Injector);
	private readonly menus = viewChildren(UiActionMenu);
	private dragCancelled = false;

	protected readonly rowMoves = movesFor({ up: true, down: true });
	protected readonly firstRowMoves = movesFor({ up: false, down: true });
	protected readonly lastRowMoves = movesFor({ up: true, down: false });

	protected readonly isMovable = computed(
		() => this.editable() && this.card().rows.length > 1
	);

	protected startDrag() {
		this.dragCancelled = false;
	}

	protected cancelDrag() {
		this.dragCancelled = true;
	}

	protected onDropped({ previousIndex, currentIndex }: CdkDragDrop<unknown>) {
		if (previousIndex !== currentIndex && !this.dragCancelled) {
			this.move(previousIndex, currentIndex);
		}
	}

	protected onHandleKey(event: Event, index: number, move: string) {
		event.preventDefault();
		this.moveOneStep(index, move);
	}

	protected moveOneStep(index: number, move: string) {
		const toIndex = move === "moveUp" ? index - 1 : index + 1;
		if (toIndex < 0 || toIndex >= this.card().rows.length) {
			return;
		}
		const rowId = this.move(index, toIndex);
		afterNextRender(
			() => {
				const shownIndex = this.card().rows.findIndex(
					({ id }) => id === rowId
				);
				this.menus().at(shownIndex)?.focusTrigger();
			},
			{ injector: this.injector }
		);
	}

	private move(fromIndex: number, toIndex: number): string {
		const { id } = this.card().rows[fromIndex];
		this.rowMoved.emit({ rowId: id, toIndex });

		return id;
	}
}

function movesFor({
	up,
	down
}: Record<"up" | "down", boolean>): readonly UiActionMenuItem[] {
	return [
		{ id: "moveUp", label: "Subir", icon: "arrow_upward", disabled: !up },
		{
			id: "moveDown",
			label: "Bajar",
			icon: "arrow_downward",
			disabled: !down
		}
	];
}
