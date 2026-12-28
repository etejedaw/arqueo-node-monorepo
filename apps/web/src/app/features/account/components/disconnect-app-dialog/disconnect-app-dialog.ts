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
import { ConnectionsService } from "../../connections";
import {
	type DisconnectAppData,
	type DisconnectAppResult
} from "./disconnect-app-dialog.model";

const NOT_FOUND_STATUS = 404;
const DISCONNECT_FAILED_MESSAGE =
	"No se pudo desconectar la app. Inténtalo de nuevo.";

@Component({
	selector: "app-disconnect-app-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Desconectar ' + app.clientName"
			icon="link_off"
			tone="danger"
			size="sm"
			[flush]="true"
			subheading="Deja de entrar a tu libro de inmediato. Lo que ya anotó se queda como está, y para volver a usarla tendrás que conectarla de nuevo desde la app."
			[dismissible]="!isDisconnecting()"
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
					[attr.aria-busy]="isDisconnecting() || null"
					(click)="confirm()"
				>
					{{ isDisconnecting() ? "Desconectando…" : "Desconectar" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DisconnectAppDialog {
	private readonly dialogRef = injectDialogRef<
		DisconnectAppData,
		DisconnectAppResult
	>();
	private readonly connections = inject(ConnectionsService);
	private readonly toast = inject(ToastService);

	protected readonly app = this.dialogRef.data.app;
	protected readonly isDisconnecting = signal(false);

	protected confirm() {
		if (this.isDisconnecting()) {
			return;
		}
		this.isDisconnecting.set(true);
		this.connections.disconnect(this.app.id).subscribe({
			next: () => {
				this.toast.success(`Desconectaste ${this.app.clientName}.`);
				this.dialogRef.close({ changed: true });
			},
			error: (error: unknown) => {
				this.isDisconnecting.set(false);
				reportHttpFailure(this.toast, error, DISCONNECT_FAILED_MESSAGE);
				if (
					error instanceof HttpErrorResponse &&
					error.status === NOT_FOUND_STATUS
				) {
					this.dialogRef.close({ changed: true });
				}
			}
		});
	}

	protected dismiss() {
		if (this.isDisconnecting()) {
			return;
		}
		this.dialogRef.close({ changed: false });
	}
}
