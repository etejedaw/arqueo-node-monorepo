import { HttpErrorResponse } from "@angular/common/http";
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
import { ContactSummaryService } from "../../contact-summary";
import {
	type SendSummaryData,
	type SendSummaryResult
} from "./send-summary-dialog.model";

const CONTACT_CHANGED_STATUSES = [404, 409];
const SEND_FAILED_MESSAGE = "No se pudo enviar el resumen. Inténtalo de nuevo.";

@Component({
	selector: "app-send-summary-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Enviar resumen a ' + contact.name"
			icon="mail"
			size="sm"
			[flush]="true"
			[subheading]="
				'El resumen de ' +
				monthText +
				' le llegará a ' +
				contact.email +
				', tal como está ahora.'
			"
			[dismissible]="!isSending()"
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
					type="button"
					[attr.aria-busy]="isSending() || null"
					(click)="confirm()"
				>
					{{ isSending() ? "Enviando…" : "Enviar" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SendSummaryDialog {
	private readonly dialogRef = injectDialogRef<
		SendSummaryData,
		SendSummaryResult
	>();
	private readonly summaryService = inject(ContactSummaryService);
	private readonly toast = inject(ToastService);

	protected readonly contact = this.dialogRef.data.contact;
	protected readonly monthText = monthLabel(
		this.dialogRef.data.month
	).toLowerCase();
	protected readonly isSending = signal(false);

	protected confirm() {
		if (this.isSending()) {
			return;
		}
		this.isSending.set(true);
		this.summaryService
			.sendByEmail(this.dialogRef.data.month, this.contact.id)
			.subscribe({
				next: () => {
					this.toast.success(
						`Enviamos el resumen a ${this.contact.email}.`
					);
					this.dialogRef.close({ contactChanged: false });
				},
				error: (error: unknown) => {
					this.isSending.set(false);
					reportHttpFailure(this.toast, error, SEND_FAILED_MESSAGE);
					if (
						error instanceof HttpErrorResponse &&
						CONTACT_CHANGED_STATUSES.includes(error.status)
					) {
						this.dialogRef.close({ contactChanged: true });
					}
				}
			});
	}

	protected dismiss() {
		if (this.isSending()) {
			return;
		}
		this.dialogRef.close({ contactChanged: false });
	}
}
