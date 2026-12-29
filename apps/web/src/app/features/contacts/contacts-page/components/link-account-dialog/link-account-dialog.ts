import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ContactLinksService } from "../../../../../core/services/contact-links";
import { ToastService } from "../../../../../core/services/toast";
import { reportHttpFailure } from "../../../../../core/utils/http-failure";
import {
	UiButton,
	UiChipGroup,
	type UiChipOption,
	UiDialog
} from "../../../../../shared/ui";
import {
	type LinkAccountData,
	type LinkAccountResult
} from "./link-account-dialog.model";

const LINK_FAILED_MESSAGE =
	"No se pudo vincular la cuenta. Inténtalo de nuevo.";

@Component({
	selector: "app-link-account-dialog",
	imports: [UiButton, UiChipGroup, UiDialog],
	template: `
		<ui-dialog
			[heading]="'Vincular a ' + contact.name"
			size="sm"
			[subheading]="
				'Quien use la cuenta que elijas verá, mes a mes, lo que ' +
				contact.name +
				' tiene contigo. Nada más de tus finanzas.'
			"
			[dismissible]="!isLinking()"
			(closed)="dismiss()"
		>
			@if (options.length > 0) {
				<ui-chip-group
					mode="single"
					label="Cuenta"
					[allowEmpty]="false"
					[options]="options"
					[value]="chosen()"
					(valueChange)="chosen.set($event)"
				/>
				@if (showsMissing()) {
					<p role="alert" class="m-0 mt-3 text-sm text-danger">
						Elige una cuenta.
					</p>
				}
			} @else {
				<p class="m-0 text-row text-fg-secondary">
					No hay cuentas activas sin vincular con tus contactos.
					Créala primero en Mi cuenta, en Usuarios.
				</p>
			}
			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="dismiss()"
				>
					{{ options.length > 0 ? "Cancelar" : "Cerrar" }}
				</button>
				@if (options.length > 0) {
					<button
						uiButton
						type="button"
						[attr.aria-busy]="isLinking() || null"
						(click)="confirm()"
					>
						{{ isLinking() ? "Vinculando…" : "Vincular" }}
					</button>
				}
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class LinkAccountDialog {
	private readonly dialogRef = injectDialogRef<
		LinkAccountData,
		LinkAccountResult
	>();
	private readonly links = inject(ContactLinksService);
	private readonly toast = inject(ToastService);

	protected readonly contact = this.dialogRef.data.contact;
	protected readonly options = this.dialogRef.data.accounts.map(
		({ id, name, email }): UiChipOption => ({
			value: id,
			label: `${name} (${email})`
		})
	);
	protected readonly chosen = signal<readonly string[]>([]);
	protected readonly showsMissing = signal(false);
	protected readonly isLinking = signal(false);

	protected confirm() {
		if (this.isLinking()) {
			return;
		}
		const userId = this.chosen().at(0);
		this.showsMissing.set(!userId);
		if (!userId) {
			return;
		}
		this.isLinking.set(true);
		this.links.link({ contactId: this.contact.id, userId }).subscribe({
			next: () => {
				this.toast.success(
					`Vinculaste a ${this.contact.name}. Ya puede ver lo que tiene contigo.`
				);
				this.dialogRef.close({ changed: true });
			},
			error: (error: unknown) => {
				reportHttpFailure(this.toast, error, LINK_FAILED_MESSAGE);
				this.dialogRef.close({ changed: true });
			}
		});
	}

	protected dismiss() {
		if (!this.isLinking()) {
			this.dialogRef.close({ changed: false });
		}
	}
}
