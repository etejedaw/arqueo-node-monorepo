import {
	ChangeDetectionStrategy,
	Component,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, validate } from "@angular/forms/signals";

import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";
import { type ProfileFormModel } from "./profile-form.model";

const NAME_MAX_LENGTH = 80;
const SAVE_FAILED_MESSAGE = "No se pudo guardar tu nombre. Inténtalo de nuevo.";

function characterCount(text: string): number {
	return [...text].length;
}

@Component({
	selector: "app-profile-form",
	imports: [FormField, UiButton, UiFieldError, UiFieldLabel, UiInput],
	templateUrl: "./profile-form.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfileForm {
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly nameInput =
		viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

	protected readonly shownError = shownError;
	protected readonly user = this.auth.user;
	protected readonly isSaving = signal(false);
	protected readonly model = signal<ProfileFormModel>({
		name: this.user()?.name ?? ""
	});

	protected readonly profileForm = form(this.model, path => {
		validate(path.name, ({ value }) => {
			const name = value().trim();
			if (!name) {
				return { kind: "required", message: "Escribe tu nombre." };
			}
			return characterCount(name) > NAME_MAX_LENGTH
				? {
						kind: "length",
						message: `Usa como máximo ${NAME_MAX_LENGTH} caracteres.`
					}
				: null;
		});
	});

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.profileForm().invalid()) {
			this.profileForm().markAsTouched();
			this.nameInput().nativeElement.focus();
			return;
		}
		const name = this.model().name.trim();
		if (name === this.user()?.name) {
			this.model.set({ name });
			this.toast.info("No hay cambios que guardar.");
			return;
		}
		this.save(name);
	}

	private save(name: string) {
		const submitted = this.model();
		this.isSaving.set(true);
		this.auth.updateName(name).subscribe({
			next: user => {
				this.isSaving.set(false);
				if (this.model().name === submitted.name) {
					this.model.set({ name: user.name });
				}
				this.toast.success("Guardamos tu nombre.");
			},
			error: (error: unknown) => {
				this.isSaving.set(false);
				reportHttpFailure(this.toast, error, SAVE_FAILED_MESSAGE);
			}
		});
	}
}
