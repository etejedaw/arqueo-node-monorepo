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
	type ShareContactData,
	type ShareContactResult
} from "./share-contact-dialog.model";

const SHARE_FAILED_MESSAGE = "No se pudo compartir. Inténtalo de nuevo.";

@Component({
	selector: "app-share-contact-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Compartir con ' + contact.name + ' en Arqueo'"
			size="sm"
			[subheading]="
				'Quien entre a este Arqueo con ' +
				contact.email +
				' verá, mes a mes, lo que tiene contigo en ese contacto, también los meses pasados. Nada más de tus finanzas.'
			"
			[dismissible]="!isSharing()"
			(closed)="dismiss()"
		>
			<p class="m-0 text-row text-fg-secondary">
				Si todavía no tiene una cuenta, lo verá cuando un administrador
				la cree con ese email. Revisa que esté bien escrito.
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
					[attr.aria-busy]="isSharing() || null"
					(click)="confirm()"
				>
					{{ isSharing() ? "Guardando…" : "Compartir" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShareContactDialog {
	private readonly dialogRef = injectDialogRef<
		ShareContactData,
		ShareContactResult
	>();
	private readonly contacts = inject(ContactsService);
	private readonly toast = inject(ToastService);

	protected readonly contact = this.dialogRef.data.contact;
	protected readonly isSharing = signal(false);

	protected confirm() {
		if (this.isSharing()) {
			return;
		}
		this.isSharing.set(true);
		this.contacts.share(this.contact.id).subscribe({
			next: () => {
				this.toast.success(
					`Compartiste con ${this.contact.name} lo que tiene contigo.`
				);
				this.dialogRef.close({ changed: true });
			},
			error: (error: unknown) => {
				reportHttpFailure(this.toast, error, SHARE_FAILED_MESSAGE);
				this.dialogRef.close({ changed: true });
			}
		});
	}

	protected dismiss() {
		if (!this.isSharing()) {
			this.dialogRef.close({ changed: false });
		}
	}
}
