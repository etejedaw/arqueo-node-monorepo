import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { UsersService } from "../../../../core/services/users";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import {
	type DeleteUserData,
	type DeleteUserResult
} from "./delete-user-dialog.model";

const DELETE_FAILED_MESSAGE =
	"No se pudo borrar la cuenta. Inténtalo de nuevo.";

@Component({
	selector: "app-delete-user-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Borrar la cuenta de ' + user.name"
			icon="delete_forever"
			tone="danger"
			size="sm"
			[subheading]="user.email"
			[dismissible]="!isDeleting()"
			(closed)="dismiss()"
		>
			<p class="m-0 text-row text-fg">
				Se borran para siempre la cuenta y
				<strong class="font-semibold">todas sus finanzas</strong>: sus
				meses, secciones, asientos y contactos. No se puede deshacer.
			</p>
			@if (!user.deletedAt) {
				<p class="m-0 mt-3 text-base text-fg-secondary">
					Si solo quieres quitarle el acceso, desactívala: conserva
					todo y se puede reactivar.
				</p>
			}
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
					{{
						isDeleting() ? "Borrando…" : "Borrar cuenta y finanzas"
					}}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeleteUserDialog {
	private readonly dialogRef = injectDialogRef<
		DeleteUserData,
		DeleteUserResult
	>();
	private readonly users = inject(UsersService);
	private readonly toast = inject(ToastService);

	protected readonly user = this.dialogRef.data.user;
	protected readonly isDeleting = signal(false);

	protected confirm() {
		if (this.isDeleting()) {
			return;
		}
		this.isDeleting.set(true);
		this.users.remove(this.user.id).subscribe({
			next: () => {
				this.toast.success(`Borraste la cuenta de ${this.user.name}.`);
				this.dialogRef.close({ changed: true });
			},
			error: (error: unknown) => {
				reportHttpFailure(this.toast, error, DELETE_FAILED_MESSAGE);
				this.dialogRef.close({ changed: true });
			}
		});
	}

	protected dismiss() {
		if (!this.isDeleting()) {
			this.dialogRef.close({ changed: false });
		}
	}
}
