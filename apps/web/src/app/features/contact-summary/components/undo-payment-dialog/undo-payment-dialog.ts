import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import { injectPrivateMoney } from "../../../../shared/utils/private-money";
import { ContactSummaryService } from "../../contact-summary";
import {
	type UndoPaymentData,
	type UndoPaymentResult
} from "./undo-payment-dialog.model";

const PAYMENT_CHANGED_STATUSES = [404, 409];
const UNDO_FAILED_MESSAGE = "No se pudo deshacer el pago. Inténtalo de nuevo.";

@Component({
	selector: "app-undo-payment-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			heading="¿Deshacer este pago?"
			icon="undo"
			tone="danger"
			size="sm"
			[subheading]="explanation()"
			[dismissible]="!isUndoing()"
			(closed)="dismiss()"
		>
			<p class="m-0 text-sm text-fg-secondary">
				La versión sigue en el historial.
			</p>

			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="dismiss()"
				>
					No, volver
				</button>
				<button
					uiButton
					variant="danger"
					type="button"
					[attr.aria-busy]="isUndoing() || null"
					(click)="undo()"
				>
					{{ isUndoing() ? "Deshaciendo…" : "Sí, deshacer pago" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UndoPaymentDialog {
	private readonly dialogRef = injectDialogRef<
		UndoPaymentData,
		UndoPaymentResult
	>();
	private readonly summaryService = inject(ContactSummaryService);
	private readonly toast = inject(ToastService);
	private readonly money = injectPrivateMoney();

	protected readonly isUndoing = signal(false);
	protected readonly explanation = computed(() => {
		const { amount, versionNumber } = this.dialogRef.data.payment;
		return `Se borrará el pago de ${this.money.format(amount)} de la versión ${versionNumber}.`;
	});

	protected undo() {
		if (this.isUndoing()) {
			return;
		}
		const { month, contactId, payment } = this.dialogRef.data;
		this.isUndoing.set(true);
		this.summaryService
			.undoPayment(month, contactId, payment.id)
			.subscribe({
				next: () => {
					this.toast.success("Deshicimos el pago.");
					this.dialogRef.close({ isOutdated: true });
				},
				error: (error: unknown) => {
					this.isUndoing.set(false);
					reportHttpFailure(this.toast, error, UNDO_FAILED_MESSAGE);
					if (
						error instanceof HttpErrorResponse &&
						PAYMENT_CHANGED_STATUSES.includes(error.status)
					) {
						this.dialogRef.close({ isOutdated: true });
					}
				}
			});
	}

	protected dismiss() {
		if (!this.isUndoing()) {
			this.dialogRef.close({ isOutdated: false });
		}
	}
}
