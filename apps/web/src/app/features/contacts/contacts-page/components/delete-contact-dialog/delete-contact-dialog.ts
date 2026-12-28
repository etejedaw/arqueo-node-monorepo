import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ContactsService } from "../../../../../core/services/contacts";
import { ToastService } from "../../../../../core/services/toast";
import { reportHttpFailure } from "../../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../../shared/ui";
import {
	type DeleteContactData,
	type DeleteContactResult
} from "./delete-contact-dialog.model";

const OUTDATED_CONTACT_STATUSES: readonly number[] = [404, 409];
const DELETE_FAILED_MESSAGE =
	"No se pudo eliminar el contacto. Inténtalo de nuevo.";

@Component({
	selector: "app-delete-contact-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Eliminar a ' + contact.name"
			icon="delete"
			tone="danger"
			size="sm"
			[flush]="true"
			subheading="Se borra para siempre, con su alias y su email. Si todavía aparece en algún mes no se podrá eliminar, para no cambiar esas cuentas."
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
					{{ isDeleting() ? "Eliminando…" : "Eliminar contacto" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeleteContactDialog {
	private readonly dialogRef = injectDialogRef<
		DeleteContactData,
		DeleteContactResult
	>();
	private readonly contacts = inject(ContactsService);
	private readonly toast = inject(ToastService);

	protected readonly contact = this.dialogRef.data.contact;
	protected readonly isDeleting = signal(false);

	protected confirm() {
		if (this.isDeleting()) {
			return;
		}
		this.isDeleting.set(true);
		this.contacts.remove(this.contact.id).subscribe({
			next: () => {
				this.toast.success(`Eliminaste a ${this.contact.name}.`);
				this.dialogRef.close({ changed: true });
			},
			error: (error: unknown) => {
				this.isDeleting.set(false);
				reportHttpFailure(this.toast, error, DELETE_FAILED_MESSAGE);
				if (
					error instanceof HttpErrorResponse &&
					OUTDATED_CONTACT_STATUSES.includes(error.status)
				) {
					this.dialogRef.close({ changed: true });
				}
			}
		});
	}

	protected dismiss() {
		if (this.isDeleting()) {
			return;
		}
		this.dialogRef.close({ changed: false });
	}
}
