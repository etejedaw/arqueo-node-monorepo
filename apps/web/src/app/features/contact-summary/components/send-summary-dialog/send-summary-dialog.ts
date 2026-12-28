import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, validate } from "@angular/forms/signals";
import { injectDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiDialog,
	UiEmailList,
	UiFieldError,
	UiFieldLabel
} from "../../../../shared/ui";
import { isFullEmail } from "../../../../shared/utils/email-rules";
import { shownError } from "../../../../shared/utils/field-error";
import { monthLabel } from "../../../../shared/utils/month-calendar";
import { ContactSummaryService } from "../../contact-summary";
import {
	type SendSummaryData,
	type SendSummaryFormModel,
	type SendSummaryResult
} from "./send-summary-dialog.model";

const CONTACT_CHANGED_STATUSES = [404, 409];
const SEND_FAILED_MESSAGE = "No se pudo enviar el resumen. Inténtalo de nuevo.";

const MAX_COPIES = 3;

@Component({
	selector: "app-send-summary-dialog",
	imports: [
		FormField,
		UiButton,
		UiDialog,
		UiEmailList,
		UiFieldError,
		UiFieldLabel
	],
	template: `
		<ui-dialog
			[heading]="'Enviar resumen a ' + contact.name"
			icon="mail"
			size="sm"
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
			<form id="send-summary-form" novalidate (submit)="onSubmit($event)">
				<label uiFieldLabel for="send-summary-cc">CC (opcional)</label>
				<ui-email-list
					inputId="send-summary-cc"
					placeholder="Ej: ana@correo.cl"
					[formField]="sendForm.cc"
					[describedBy]="
						shownError(sendForm.cc())
							? 'send-summary-cc-error'
							: 'send-summary-cc-hint'
					"
				/>
				@if (shownError(sendForm.cc()); as message) {
					<ui-field-error id="send-summary-cc-error">{{
						message
					}}</ui-field-error>
				} @else {
					<p
						id="send-summary-cc-hint"
						class="m-0 mt-1.5 text-xs text-fg-muted"
					>
						Hasta 3 correos, separados por comas. Todos ven quién
						más lo recibe.
					</p>
				}
			</form>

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
					type="submit"
					form="send-summary-form"
					[attr.aria-busy]="isSending() || null"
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
	private readonly ccList = viewChild.required(UiEmailList);

	protected readonly shownError = shownError;
	protected readonly contact = this.dialogRef.data.contact;
	protected readonly monthText = monthLabel(
		this.dialogRef.data.month
	).toLowerCase();
	protected readonly isSending = signal(false);
	protected readonly model = signal<SendSummaryFormModel>({ cc: [] });
	protected readonly sendForm = form(this.model, path => {
		validate(path.cc, ({ value }) => {
			const addresses = value();
			const invalid = addresses.find(address => !isFullEmail(address));
			if (invalid) {
				return {
					kind: "email",
					message: `"${invalid}" no es un email válido.`
				};
			}
			return addresses.length > MAX_COPIES
				? {
						kind: "count",
						message: `Usa como máximo ${MAX_COPIES} correos en copia.`
					}
				: null;
		});
	});

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSending()) {
			return;
		}
		if (this.sendForm().invalid()) {
			this.sendForm().markAsTouched();
			this.ccList().focus();
			return;
		}
		const { cc } = this.model();
		this.isSending.set(true);
		this.summaryService
			.sendByEmail(this.dialogRef.data.month, this.contact.id, cc)
			.subscribe({
				next: () => {
					this.toast.success(
						`Enviamos el resumen a ${[this.contact.email, ...cc].join(", ")}.`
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
