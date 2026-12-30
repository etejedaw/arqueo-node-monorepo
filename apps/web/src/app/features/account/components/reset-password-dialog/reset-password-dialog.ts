import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { type EmailedPasswordLink } from "../../../../core/models";
import { ToastService } from "../../../../core/services/toast";
import { UsersService } from "../../../../core/services/users";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import { PasswordReveal } from "../password-reveal/password-reveal";
import {
	type ResetPasswordData,
	type ResetPasswordResult
} from "./reset-password-dialog.model";

const RESET_FAILED_MESSAGE =
	"No se pudo resetear la contraseña. Inténtalo de nuevo.";

@Component({
	selector: "app-reset-password-dialog",
	imports: [PasswordReveal, UiButton, UiDialog],
	template: `
		@if (emailedLink(); as link) {
			<ui-dialog
				heading="Enlace enviado"
				size="sm"
				(closed)="close(true)"
			>
				<p class="m-0 text-row text-fg">
					Le enviamos un enlace a
					<span class="font-medium wrap-anywhere">{{
						link.emailedTo
					}}</span>
					para que elija su contraseña nueva.
				</p>
				<p class="m-0 mt-3 text-base text-fg-secondary">
					Vence en {{ link.expiresInHours }} horas y sirve una sola
					vez. La contraseña anterior ya no sirve. Si no le llega,
					puedes resetearla otra vez.
				</p>
				<ng-container dialogFooter>
					<button uiButton type="button" (click)="close(true)">
						Listo
					</button>
				</ng-container>
			</ui-dialog>
		} @else if (password(); as password) {
			<ui-dialog
				heading="Contraseña nueva"
				size="sm"
				[dismissible]="false"
			>
				<app-password-reveal
					[password]="password"
					[userName]="user.name"
				/>
				<ng-container dialogFooter>
					<button uiButton type="button" (click)="close(true)">
						Listo
					</button>
				</ng-container>
			</ui-dialog>
		} @else {
			<ui-dialog
				[heading]="'Resetear la contraseña de ' + user.name"
				icon="lock_reset"
				size="sm"
				[flush]="true"
				[subheading]="
					'Su contraseña actual deja de servir, se cierran sus sesiones y se desconectan sus apps. Le enviaremos un enlace a ' +
					user.email +
					' para que elija otra. Si esta instancia no envía correos, te mostraremos una contraseña nueva una sola vez.'
				"
				[dismissible]="!isResetting()"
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
						[attr.aria-busy]="isResetting() || null"
						(click)="confirm()"
					>
						{{
							isResetting()
								? "Reseteando…"
								: "Resetear contraseña"
						}}
					</button>
				</ng-container>
			</ui-dialog>
		}
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResetPasswordDialog {
	private readonly dialogRef = injectDialogRef<
		ResetPasswordData,
		ResetPasswordResult
	>();
	private readonly users = inject(UsersService);
	private readonly toast = inject(ToastService);

	protected readonly user = this.dialogRef.data.user;
	protected readonly isResetting = signal(false);
	protected readonly password = signal<string | null>(null);
	protected readonly emailedLink = signal<EmailedPasswordLink | null>(null);

	protected confirm() {
		if (this.isResetting()) {
			return;
		}
		this.isResetting.set(true);
		this.users.resetPassword(this.user.id).subscribe({
			next: reset => {
				this.isResetting.set(false);
				if ("password" in reset) {
					this.password.set(reset.password);
				} else {
					this.emailedLink.set(reset);
				}
			},
			error: (error: unknown) => {
				reportHttpFailure(this.toast, error, RESET_FAILED_MESSAGE);
				this.close(true);
			}
		});
	}

	protected dismiss() {
		if (!this.isResetting()) {
			this.close(false);
		}
	}

	protected close(changed: boolean) {
		this.dialogRef.close({ changed });
	}
}
