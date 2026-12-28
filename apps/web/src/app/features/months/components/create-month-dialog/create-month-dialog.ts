import { HttpErrorResponse } from "@angular/common/http";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { type MonthRef } from "../../../../core/models";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog, UiMonthYearGrid } from "../../../../shared/ui";
import {
	closestFreeMonth,
	FIRST_YEAR,
	includesMonth,
	LAST_YEAR,
	monthLabel
} from "../../../../shared/utils/month-calendar";
import { monthCreationHint } from "../../month-creation-hint";
import { PeriodsService } from "../../periods";
import {
	type CreateMonthData,
	type CreateMonthResult
} from "./create-month-dialog.model";

const CONFLICT_STATUS = 409;
const CREATE_FAILED_MESSAGE = "No se pudo crear el mes. Inténtalo de nuevo.";

function firstDayOf({ year, month }: MonthRef): Date {
	return new Date(year, month - 1, 1);
}

@Component({
	selector: "app-create-month-dialog",
	imports: [UiButton, UiDialog, UiMonthYearGrid],
	template: `
		<ui-dialog
			heading="Crear otro mes"
			icon="calendar_month"
			size="sm"
			[dismissible]="!isCreating()"
			(closed)="dismiss()"
		>
			<ui-month-year-grid
				[month]="chosenDate()"
				[min]="firstDate"
				[max]="lastDate"
				[unavailableMonths]="existingDates"
				unavailableLabel="ya existe"
				(yearChosen)="choose($event)"
				(monthChosen)="choose($event)"
			/>
			@if (existingDates.length > 0) {
				<p class="m-0 mt-3 text-compact text-fg-muted">
					Los meses tachados ya existen.
				</p>
			}
			<p
				role="status"
				class="m-0 mt-4 border-t border-line pt-4 text-base text-pretty text-fg-secondary"
			>
				<strong class="block font-semibold text-fg">{{
					alreadyExists() ? label() + " ya existe" : label()
				}}</strong>
				{{ explanation() }}
			</p>
			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="dismiss()"
				>
					Cancelar
				</button>
				<button
					uiButton
					type="button"
					[attr.aria-busy]="isCreating() || null"
					(click)="confirm()"
				>
					{{ confirmLabel() }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class CreateMonthDialog {
	private readonly dialogRef = injectDialogRef<
		CreateMonthData,
		CreateMonthResult
	>();
	private readonly periodsService = inject(PeriodsService);
	private readonly toast = inject(ToastService);
	private readonly data = this.dialogRef.data;
	private readonly grid = viewChild.required(UiMonthYearGrid);

	protected readonly firstDate = new Date(FIRST_YEAR, 0, 1);
	protected readonly lastDate = new Date(LAST_YEAR, 11, 31);
	protected readonly existingDates = this.data.periods.map(firstDayOf);

	private readonly chosen = signal<MonthRef>(
		closestFreeMonth(this.data.periods, this.data.shown) ?? this.data.shown
	);
	protected readonly isCreating = signal(false);
	protected readonly chosenDate = computed(() => firstDayOf(this.chosen()));
	protected readonly label = computed(() => monthLabel(this.chosen()));
	protected readonly alreadyExists = computed(() =>
		includesMonth(this.data.periods, this.chosen())
	);
	protected readonly explanation = computed(() =>
		this.alreadyExists()
			? "Elige un mes que no esté tachado."
			: monthCreationHint(this.chosen(), this.data.periods)
	);
	protected readonly confirmLabel = computed(() => {
		if (this.alreadyExists()) {
			return "Crear mes";
		}
		const name = this.label().toLowerCase();
		return this.isCreating() ? `Creando ${name}…` : `Crear ${name}`;
	});

	constructor() {
		afterNextRender({ write: () => this.grid().focusShownMonth() });
	}

	protected choose(date: Date) {
		if (this.isCreating()) {
			return;
		}
		this.chosen.set({
			year: date.getFullYear(),
			month: date.getMonth() + 1
		});
	}

	protected confirm() {
		if (this.isCreating()) {
			return;
		}
		if (this.alreadyExists()) {
			this.grid().focusShownMonth();
			return;
		}
		const month = this.chosen();
		this.isCreating.set(true);
		this.periodsService.create(month).subscribe({
			next: () => this.dialogRef.close({ created: month }),
			error: (error: unknown) => {
				this.isCreating.set(false);
				reportHttpFailure(this.toast, error, CREATE_FAILED_MESSAGE);
				if (
					error instanceof HttpErrorResponse &&
					error.status === CONFLICT_STATUS
				) {
					this.dialogRef.close({ created: month });
				}
			}
		});
	}

	protected dismiss() {
		if (this.isCreating()) {
			return;
		}
		this.dialogRef.close({ created: null });
	}
}
