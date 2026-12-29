import { HttpErrorResponse } from "@angular/common/http";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	Injector,
	signal,
	viewChild
} from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { type Observable } from "rxjs";

import {
	type MonthRef,
	type Period,
	type SectionType,
	type Transaction
} from "../../../core/models";
import { DialogService } from "../../../core/services/dialog";
import { ToastService } from "../../../core/services/toast";
import { reportHttpFailure } from "../../../core/utils/http-failure";
import {
	UiButton,
	UiEmptyState,
	UiSegmentedControl,
	type UiSegmentedOption
} from "../../../shared/ui";
import {
	closestMonth,
	currentMonth,
	isSameMonth,
	monthLabel,
	monthPath,
	parseMonth
} from "../../../shared/utils/month-calendar";
import { isClosedMonth } from "../closed-month";
import { CollapsedSectionsService } from "../collapsed-sections";
import { CreateMonthDialog } from "../components/create-month-dialog/create-month-dialog";
import {
	type CreateMonthData,
	type CreateMonthResult
} from "../components/create-month-dialog/create-month-dialog.model";
import { DeleteMonthDialog } from "../components/delete-month-dialog/delete-month-dialog";
import {
	type DeleteMonthData,
	type DeleteMonthResult
} from "../components/delete-month-dialog/delete-month-dialog.model";
import { DeleteSectionDialog } from "../components/delete-section-dialog/delete-section-dialog";
import {
	type DeleteSectionData,
	type DeleteSectionResult
} from "../components/delete-section-dialog/delete-section-dialog.model";
import { LedgerPage } from "../components/ledger-page/ledger-page";
import {
	type LedgerRowMove,
	type LedgerSectionAction,
	type LedgerSectionMove
} from "../components/ledger-page/ledger-page.model";
import { MissingMonth } from "../components/missing-month/missing-month";
import { MonthHero } from "../components/month-hero/month-hero";
import { MonthSkeleton } from "../components/month-skeleton/month-skeleton";
import { MonthStrip } from "../components/month-strip/month-strip";
import { RowDetail } from "../components/row-detail/row-detail";
import {
	type RowDetailData,
	type RowDetailResult
} from "../components/row-detail/row-detail.model";
import { RowEditor } from "../components/row-editor/row-editor";
import {
	type RowEditorData,
	type RowEditorResult
} from "../components/row-editor/row-editor.model";
import { SectionEditor } from "../components/section-editor/section-editor";
import {
	type SectionEditorData,
	type SectionEditorResult
} from "../components/section-editor/section-editor.model";
import { injectMonthData } from "../inject-month-data";
import { injectPaidToggle } from "../inject-paid-toggle";
import { PeriodsService } from "../periods";

const CONFLICT_STATUS = 409;
const SHOWN_PAGE_CLASS = "block";
const HIDDEN_PAGE_CLASS = "hidden lg:block";
const INCOME_PAGE_CLASS = "lg:border-r lg:border-line";
const PAGE_OPTIONS: readonly UiSegmentedOption<SectionType>[] = [
	{ value: "income", label: "Entradas" },
	{ value: "expense", label: "Salidas" }
];
const CLOSE_MONTH_FAILED_MESSAGE =
	"No se pudo cerrar el mes. Inténtalo de nuevo.";
const REOPEN_MONTH_FAILED_MESSAGE =
	"No se pudo abrir el mes. Inténtalo de nuevo.";
const CREATE_MONTH_FAILED_MESSAGE =
	"No se pudo crear el mes. Inténtalo de nuevo.";

@Component({
	selector: "app-month-page",
	imports: [
		LedgerPage,
		MissingMonth,
		MonthHero,
		MonthSkeleton,
		MonthStrip,
		UiButton,
		UiEmptyState,
		UiSegmentedControl
	],
	templateUrl: "./month-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthPage {
	private readonly router = inject(Router);
	private readonly dialogs = inject(DialogService);
	private readonly periodsService = inject(PeriodsService);
	protected readonly collapsedSections = inject(CollapsedSectionsService);
	private readonly toast = inject(ToastService);
	private readonly injector = inject(Injector);
	private readonly hero = viewChild.required(MonthHero);
	private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
		requireSync: true
	});

	protected readonly today = currentMonth();
	protected readonly month = computed<MonthRef>(
		() =>
			parseMonth(this.params().get("year"), this.params().get("month")) ??
			this.today
	);
	protected readonly label = computed(() => monthLabel(this.month()));
	protected readonly pageOptions = PAGE_OPTIONS;
	protected readonly shownPage = signal<SectionType>("expense");
	protected readonly periods = rxResource({
		stream: () => this.periodsService.list()
	});
	protected readonly data = injectMonthData(this.month);
	protected readonly paid = injectPaidToggle({
		month: this.month,
		rows: computed(() => this.data.view()?.rows),
		saved: () => this.data.reload()
	});
	protected readonly creatingMonth = signal<MonthRef | null>(null);
	protected readonly isCreatingThisMonth = computed(() => {
		const creating = this.creatingMonth();
		return creating !== null && isSameMonth(creating, this.month());
	});
	protected readonly isClosed = computed(() =>
		isClosedMonth(this.knownPeriods(), this.month())
	);
	private readonly isChangingClosure = signal(false);
	protected readonly canAddRows = computed(
		() => !this.isClosed() && (this.data.view()?.sections.length ?? 0) > 0
	);

	protected pageClass(type: SectionType): string {
		const visibility =
			this.shownPage() === type ? SHOWN_PAGE_CLASS : HIDDEN_PAGE_CLASS;
		return type === "income"
			? `${visibility} ${INCOME_PAGE_CLASS}`
			: visibility;
	}

	protected createMonth(month: MonthRef) {
		if (this.creatingMonth()) {
			return;
		}
		this.creatingMonth.set(month);
		this.periodsService.create(month).subscribe({
			next: () => this.afterMonthCreated(month),
			error: (error: unknown) => {
				reportHttpFailure(
					this.toast,
					error,
					CREATE_MONTH_FAILED_MESSAGE
				);
				if (
					error instanceof HttpErrorResponse &&
					error.status === CONFLICT_STATUS
				) {
					this.afterMonthCreated(month);
					return;
				}
				this.creatingMonth.set(null);
			}
		});
	}

	protected openCreateMonth() {
		this.dialogs
			.open<CreateMonthData, CreateMonthResult>(CreateMonthDialog, {
				data: { shown: this.month(), periods: this.knownPeriods() }
			})
			.afterClosed.subscribe(result => {
				if (result?.created) {
					this.afterMonthCreated(result.created);
				}
			});
	}

	protected openDeleteMonth() {
		const month = this.month();
		this.dialogs
			.open<DeleteMonthData, DeleteMonthResult>(DeleteMonthDialog, {
				data: { month }
			})
			.afterClosed.subscribe(result => {
				if (result?.deleted) {
					this.afterMonthDeleted(month);
				}
			});
	}

	protected closeMonth() {
		this.changeClosure(
			this.periodsService.close(this.month()),
			`Cerraste ${this.label().toLowerCase()}. Para cambiarlo, ábrelo desde sus acciones.`,
			CLOSE_MONTH_FAILED_MESSAGE
		);
	}

	protected reopenMonth() {
		this.changeClosure(
			this.periodsService.reopen(this.month()),
			`Abriste ${this.label().toLowerCase()}. Ya puedes cambiarlo.`,
			REOPEN_MONTH_FAILED_MESSAGE
		);
	}

	protected openNewRow(sectionId: string | null = null) {
		this.openRowEditor(null, sectionId);
	}

	protected openRow(row: Transaction) {
		const view = this.data.view();
		const card = [
			...(view?.income.cards ?? []),
			...(view?.expense.cards ?? [])
		].find(({ section }) => section.id === row.sectionId);
		if (!card) {
			return;
		}
		this.dialogs
			.open<RowDetailData, RowDetailResult>(RowDetail, {
				data: {
					month: this.month(),
					section: card.section,
					row,
					paid: this.paid.isPaid(row),
					contactNames: card.contactNames,
					editable: !this.isClosed()
				}
			})
			.afterClosed.subscribe(result => {
				if (result?.edit) {
					this.openRowEditor(row, row.sectionId);
				}
			});
	}

	protected openNewSection(type: SectionType) {
		const view = this.data.view();
		if (!view) {
			return;
		}
		this.dialogs
			.open<SectionEditorData, SectionEditorResult>(SectionEditor, {
				data: {
					month: this.month(),
					section: null,
					type,
					sections: view.sections,
					rows: view.rows
				}
			})
			.afterClosed.subscribe(result => this.reloadIf(result?.changed));
	}

	protected onSectionAction({ card, action }: LedgerSectionAction) {
		const view = this.data.view();
		if (!view) {
			return;
		}
		if (action === "edit") {
			this.dialogs
				.open<SectionEditorData, SectionEditorResult>(SectionEditor, {
					data: {
						month: this.month(),
						section: card.section,
						type: card.section.type,
						sections: view.sections,
						rows: view.rows
					}
				})
				.afterClosed.subscribe(result =>
					this.reloadIf(result?.changed)
				);
			return;
		}
		this.dialogs
			.open<DeleteSectionData, DeleteSectionResult>(DeleteSectionDialog, {
				data: {
					month: this.month(),
					section: card.section,
					rowCount: card.summary.rowCount,
					total: card.summary.total
				}
			})
			.afterClosed.subscribe(result => this.reloadIf(result?.deleted));
	}

	protected onSectionMoved({ sectionId, toIndex }: LedgerSectionMove) {
		this.data.moveSection(sectionId, toIndex);
	}

	protected onRowMoved({ sectionId, rowId, toIndex }: LedgerRowMove) {
		this.data.moveRow(sectionId, rowId, toIndex);
	}

	protected retry() {
		this.data.reload();
	}

	private changeClosure(
		request: Observable<Period>,
		doneMessage: string,
		failedMessage: string
	) {
		if (this.isChangingClosure()) {
			return;
		}
		this.isChangingClosure.set(true);
		request.subscribe({
			next: saved => {
				this.isChangingClosure.set(false);
				this.periods.set(
					this.knownPeriods().map(period =>
						isSameMonth(period, saved) ? saved : period
					)
				);
				this.toast.success(doneMessage);
			},
			error: (error: unknown) => {
				this.isChangingClosure.set(false);
				reportHttpFailure(this.toast, error, failedMessage);
			}
		});
	}

	private openRowEditor(row: Transaction | null, sectionId: string | null) {
		const view = this.data.view();
		if (!view) {
			return;
		}
		this.dialogs
			.open<RowEditorData, RowEditorResult>(RowEditor, {
				data: {
					month: this.month(),
					sections: view.sections,
					row,
					sectionId
				}
			})
			.afterClosed.subscribe(result => {
				this.collapsedSections.expand(
					view.sections.filter(
						({ id }) => id === result?.addedToSectionId
					)
				);
				this.reloadIf(result?.changed);
			});
	}

	private reloadIf(changed: boolean | undefined) {
		if (changed) {
			this.data.reload();
		}
	}

	private knownPeriods(): Period[] {
		return this.periods.hasValue() ? this.periods.value() : [];
	}

	private afterMonthDeleted(month: MonthRef) {
		const remaining = this.knownPeriods().filter(
			period => !isSameMonth(period, month)
		);
		this.data.clear();
		this.periods.set(remaining);
		this.periods.reload();
		const destination = closestMonth(remaining, month) ?? this.today;
		if (isSameMonth(destination, month)) {
			this.data.reload();
		} else {
			void this.router.navigateByUrl(monthPath(destination), {
				replaceUrl: true
			});
		}
		afterNextRender(() => this.hero().focusTitle(), {
			injector: this.injector
		});
	}

	private afterMonthCreated(month: MonthRef) {
		this.creatingMonth.set(null);
		this.periods.reload();
		if (isSameMonth(month, this.month())) {
			this.data.reload();
			return;
		}
		void this.router.navigateByUrl(monthPath(month));
	}
}
