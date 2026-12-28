import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import { SessionsService } from "../../sessions";
import {
	type CloseSessionsData,
	type CloseSessionsResult
} from "./close-sessions-dialog.model";

const COPY = {
	others: {
		heading: "Cerrar las otras sesiones",
		consequence:
			"Tus otros dispositivos tendrán que entrar de nuevo. En este sigues dentro."
	},
	all: {
		heading: "Cerrar todas las sesiones",
		consequence:
			"Todos tus dispositivos tendrán que entrar de nuevo, también este."
	}
} as const;
const CLOSE_FAILED_MESSAGE =
	"No se pudieron cerrar las sesiones. Inténtalo de nuevo.";

@Component({
	selector: "app-close-sessions-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			[heading]="copy.heading"
			icon="logout"
			tone="danger"
			size="sm"
			[flush]="true"
			[subheading]="copy.consequence"
			[dismissible]="!isClosing()"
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
					[attr.aria-busy]="isClosing() || null"
					(click)="confirm()"
				>
					{{ isClosing() ? "Cerrando…" : "Cerrar sesiones" }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class CloseSessionsDialog {
	private readonly dialogRef = injectDialogRef<
		CloseSessionsData,
		CloseSessionsResult
	>();
	private readonly sessions = inject(SessionsService);
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly scope = this.dialogRef.data.scope;

	protected readonly copy = COPY[this.scope];
	protected readonly isClosing = signal(false);

	protected confirm() {
		if (this.isClosing()) {
			return;
		}
		this.isClosing.set(true);
		this.sessions.closeMany(this.scope).subscribe({
			next: () => {
				this.dialogRef.close({ changed: true });
				if (this.scope === "all") {
					this.auth.clearSession();
					return;
				}
				this.toast.success("Cerramos tus otras sesiones.");
			},
			error: (error: unknown) => {
				this.isClosing.set(false);
				reportHttpFailure(this.toast, error, CLOSE_FAILED_MESSAGE);
			}
		});
	}

	protected dismiss() {
		if (this.isClosing()) {
			return;
		}
		this.dialogRef.close({ changed: false });
	}
}
