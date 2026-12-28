import { ChangeDetectionStrategy, Component } from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { UiButton, UiDialog } from "../../../../shared/ui";
import {
	type ChangeEmailData,
	type ChangeEmailResult
} from "./change-email-dialog.model";

@Component({
	selector: "app-change-email-dialog",
	imports: [UiButton, UiDialog],
	template: `
		<ui-dialog
			heading="Cambiar tu email"
			icon="alternate_email"
			size="sm"
			[flush]="true"
			[subheading]="consequence"
			(closed)="answer(false)"
		>
			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="answer(false)"
				>
					Cancelar
				</button>
				<button uiButton type="button" (click)="answer(true)">
					Cambiar email
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChangeEmailDialog {
	private readonly dialogRef = injectDialogRef<
		ChangeEmailData,
		ChangeEmailResult
	>();

	protected readonly consequence = `Vas a entrar a Arqueo con ${this.dialogRef.data.newEmail}, y ${this.dialogRef.data.currentEmail} dejará de servir. Revisa que esté bien escrito. Tu contraseña no cambia.`;

	protected answer(confirmed: boolean) {
		this.dialogRef.close({ confirmed });
	}
}
