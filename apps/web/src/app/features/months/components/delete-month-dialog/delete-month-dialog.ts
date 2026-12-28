import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import { monthLabel } from "../../../../shared/utils/month-calendar";
import { isMissingMonth } from "../../missing-month-error";
import { PeriodsService } from "../../periods";
import {
	type DeleteMonthData,
	type DeleteMonthResult
} from "./delete-month-dialog.model";

const DELETE_FAILED_MESSAGE = "No se pudo eliminar el mes. Inténtalo de nuevo.";

@Component({
	selector: "app-delete-month-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="heading"
			icon="delete"
			tone="danger"
			size="sm"
			[flush]="true"
			subheading="Se borrarán sus secciones, sus asientos y sus ajustes con contactos, y no se puede deshacer. Los otros meses no cambian."
			[dismissible]="!isDeleting()"
			(closed)="dismiss()"
		>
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
					variant="danger"
					type="button"
					[attr.aria-busy]="isDeleting() || null"
					(click)="confirm()"
				>
					{{ isDeleting() ? "Eliminando…" : "Eliminar mes" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeleteMonthDialog {
	private readonly dialogRef = injectDialogRef<
		DeleteMonthData,
		DeleteMonthResult
	>();
	private readonly periods = inject(PeriodsService);
	private readonly toast = inject(ToastService);
	private readonly month = this.dialogRef.data.month;

	protected readonly heading = `Eliminar ${monthLabel(this.month).toLowerCase()}`;
	protected readonly isDeleting = signal(false);

	protected confirm() {
		if (this.isDeleting()) {
			return;
		}
		this.isDeleting.set(true);
		this.periods.remove(this.month).subscribe({
			next: () => this.dialogRef.close({ deleted: true }),
			error: (error: unknown) => {
				if (isMissingMonth(error)) {
					this.dialogRef.close({ deleted: true });
					return;
				}
				this.isDeleting.set(false);
				reportHttpFailure(this.toast, error, DELETE_FAILED_MESSAGE);
			}
		});
	}

	protected dismiss() {
		if (this.isDeleting()) {
			return;
		}
		this.dialogRef.close({ deleted: false });
	}
}
