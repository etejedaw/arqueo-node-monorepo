import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ContactLinksService } from "../../../../core/services/contact-links";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiChipGroup,
	type UiChipOption,
	UiDialog
} from "../../../../shared/ui";
import {
	type LinkContactData,
	type LinkContactResult
} from "./link-contact-dialog.model";

const LINK_FAILED_MESSAGE =
	"No se pudo vincular el contacto. Inténtalo de nuevo.";

@Component({
	selector: "app-link-contact-dialog",
	imports: [UiButton, UiChipGroup, UiDialog],
	template: `
		<ui-dialog
			heading="Vincular con un contacto"
			size="sm"
			[subheading]="
				user.name +
				' verá, mes a mes, lo que tiene contigo en ese contacto. Nada más de tus finanzas.'
			"
			[dismissible]="!isLinking()"
			(closed)="dismiss()"
		>
			@if (options.length > 0) {
				<ui-chip-group
					mode="single"
					label="Contacto"
					[allowEmpty]="false"
					[options]="options"
					[value]="chosen()"
					(valueChange)="chosen.set($event)"
				/>
				@if (showsMissing()) {
					<p role="alert" class="m-0 mt-3 text-sm text-danger">
						Elige un contacto.
					</p>
				}
			} @else {
				<p class="m-0 text-row text-fg-secondary">
					No tienes contactos activos sin vincular. Créalo primero en
					Contactos.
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
export class LinkContactDialog {
	private readonly dialogRef = injectDialogRef<
		LinkContactData,
		LinkContactResult
	>();
	private readonly links = inject(ContactLinksService);
	private readonly toast = inject(ToastService);

	protected readonly user = this.dialogRef.data.user;
	protected readonly options = this.dialogRef.data.contacts.map(
		({ id, name, alias }): UiChipOption => ({
			value: id,
			label: alias ? `${name} (${alias})` : name
		})
	);
	protected readonly chosen = signal<readonly string[]>([]);
	protected readonly showsMissing = signal(false);
	protected readonly isLinking = signal(false);

	protected confirm() {
		if (this.isLinking()) {
			return;
		}
		const contactId = this.chosen().at(0);
		this.showsMissing.set(!contactId);
		if (!contactId) {
			return;
		}
		this.isLinking.set(true);
		this.links.link({ contactId, userId: this.user.id }).subscribe({
			next: () => {
				this.toast.success(
					`${this.user.name} ya puede ver lo que tiene contigo.`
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
