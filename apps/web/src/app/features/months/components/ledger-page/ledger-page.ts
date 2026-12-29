import {
	CdkDrag,
	type CdkDragDrop,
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
	signal,
	viewChildren
} from "@angular/core";

import { type SectionType, type Transaction } from "../../../../core/models";
import { UiButton } from "../../../../shared/ui";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { type SectionFolding } from "../../collapsed-sections.model";
import { type PaidToggle } from "../../inject-paid-toggle";
import {
	type MonthColumn,
	type SectionCard as SectionCardData
} from "../../month-view.model";
import { SectionCard } from "../section-card/section-card";
import { type SectionMoveRequest } from "../section-card/section-card.model";
import { type RowMove } from "../section-rows/section-rows.model";
import {
	type LedgerRowMove,
	type LedgerSectionAction,
	type LedgerSectionMove
} from "./ledger-page.model";

const PAGE_COPY = {
	income: {
		heading: "Entradas",
		total: "Total entradas",
		empty: "Todavía no hay secciones de entrada.",
		closedEmpty: "Este mes se cerró sin secciones de entrada.",
		hint: "Crea una, como “Trabajo”, y anota dentro tu sueldo.",
		add: "Nueva sección de entrada"
	},
	expense: {
		heading: "Salidas",
		total: "Total salidas",
		empty: "Todavía no hay secciones de salida.",
		closedEmpty: "Este mes se cerró sin secciones de salida.",
		hint: "Crea una, como “Hogar”, y anota dentro tu arriendo.",
		add: "Nueva sección de salida"
	}
} as const satisfies Record<SectionType, Record<string, string>>;

@Component({
	selector: "app-ledger-page",
	imports: [
		CdkDrag,
		CdkDragPreview,
		CdkDropList,
		MoneyPipe,
		SectionCard,
		UiButton
	],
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
				@if (editable() && column().cards.length > 0) {
					<button
						uiButton
						variant="secondary"
						size="sm"
						type="button"
						class="ml-auto"
						[attr.aria-label]="copy().add"
						(click)="sectionAdded.emit(column().type)"
					>
						<span
							aria-hidden="true"
							class="material-icons text-base"
							>add</span
						>
						Sección
					</button>
				}
			</div>

			<p role="status" class="sr-only">{{ announcement() }}</p>

			@if (column().cards.length > 0) {
				<div
					cdkDropList
					cdkDropListLockAxis="y"
					class="flex flex-col gap-8 lg:gap-[34px]"
					(cdkDropListDropped)="onDropped($event)"
				>
					@for (card of column().cards; track card.section.id) {
						<app-section-card
							cdkDrag
							(cdkDragStarted)="startDrag()"
							class="[&.cdk-drag-placeholder]:opacity-40 motion-safe:[.cdk-drop-list-dragging_&]:transition-transform"
							[cdkDragDisabled]="
								!editable() || column().cards.length === 1
							"
							[editable]="editable()"
							[card]="card"
							[paid]="paid()"
							[collapsed]="folding().isCollapsed(card.section)"
							(collapseToggled)="folding().toggle(card.section)"
							[canMoveUp]="!$first"
							[canMoveDown]="!$last"
							(rowOpened)="rowOpened.emit($event)"
							(rowMoved)="onRowMoved(card, $event)"
							(rowAdded)="rowAdded.emit(card.section.id)"
							(action)="
								sectionAction.emit({ card, action: $event })
							"
							(moveRequested)="onMoveRequested($index, $event)"
						>
							<ng-template cdkDragPreview
								><div>
									<div
										class="flex min-h-[44px] max-w-[260px] items-center rounded-card border border-line-hover bg-surface px-5 text-row font-semibold text-fg shadow-popover"
									>
										<span class="truncate">{{
											card.section.name
										}}</span>
									</div>
								</div></ng-template
							>
						</app-section-card>
					}
				</div>
			} @else {
				<div
					class="flex flex-col items-start gap-2 rounded-card border border-dashed border-line-hover px-5 py-6"
				>
					<p class="m-0 text-compact font-medium">
						{{ editable() ? copy().empty : copy().closedEmpty }}
					</p>
					@if (editable()) {
						<p class="m-0 text-compact text-fg-secondary">
							{{ copy().hint }}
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
					}
				</div>
			}

			@let shownBalance = balance();
			<dl
				class="m-0 mt-auto grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2.5"
			>
				<div
					class="flex flex-col items-start gap-1.5 rounded-card bg-tint px-5 py-[18px]"
				>
					<dt class="text-compact font-medium text-fg-muted">
						{{ copy().total }}
					</dt>
					<dd
						class="m-0 font-display text-[24px] leading-tight font-semibold tabular-nums"
						[class.text-income]="column().type === 'income'"
						[class.text-expense]="column().type === 'expense'"
					>
						{{ total() | money }}
					</dd>
				</div>
				@if (shownBalance !== null) {
					<div
						class="flex flex-col items-start gap-1.5 rounded-card bg-balance-surface px-5 py-[18px]"
					>
						<dt class="text-compact font-medium text-balance-label">
							Saldo
						</dt>
						<dd
							class="m-0 font-display text-[24px] leading-tight font-semibold text-balance-figure tabular-nums"
						>
							{{ shownBalance | money }}
						</dd>
					</div>
				}
			</dl>
		</section>
	`,
	host: { "(document:keydown.escape)": "cancelDrag()" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class LedgerPage {
	readonly column = input.required<MonthColumn>();
	readonly total = input.required<number>();
	readonly balance = input<number | null>(null);
	readonly editable = input(true);
	readonly paid = input.required<PaidToggle>();
	readonly folding = input.required<SectionFolding>();
	readonly rowOpened = output<Transaction>();
	readonly rowMoved = output<LedgerRowMove>();
	readonly rowAdded = output<string>();
	readonly sectionAction = output<LedgerSectionAction>();
	readonly sectionMoved = output<LedgerSectionMove>();
	readonly sectionAdded = output<SectionType>();

	private readonly injector = inject(Injector);
	private readonly cards = viewChildren(SectionCard);

	private dragCancelled = false;
	protected readonly announcement = signal("");

	protected readonly copy = computed(() => PAGE_COPY[this.column().type]);
	protected readonly headingId = computed(
		() => `${this.column().type}-heading`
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

	protected onMoveRequested(
		index: number,
		{ move, control }: SectionMoveRequest
	) {
		const sectionId = this.move(
			index,
			move === "moveUp" ? index - 1 : index + 1
		);
		afterNextRender(
			() =>
				this.cards()
					.find(({ card }) => card().section.id === sectionId)
					?.focusMoveControl(control),
			{ injector: this.injector }
		);
	}

	protected onRowMoved({ section, rows }: SectionCardData, move: RowMove) {
		const row = rows.find(({ id }) => id === move.rowId);
		this.announcement.set(
			`${row?.description}: posición ${move.toIndex + 1} de ${rows.length} en ${section.name}`
		);
		this.rowMoved.emit({ ...move, sectionId: section.id });
	}

	private move(fromIndex: number, toIndex: number): string {
		const { cards } = this.column();
		const { id, name } = cards[fromIndex].section;
		this.announcement.set(
			`${name}: posición ${toIndex + 1} de ${cards.length} en ${this.copy().heading}`
		);
		this.sectionMoved.emit({ sectionId: id, toIndex });

		return id;
	}
}
