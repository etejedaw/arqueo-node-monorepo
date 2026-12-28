import {
	ChangeDetectionStrategy,
	Component,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, required, validate } from "@angular/forms/signals";
import { NgpDescription, NgpFormField } from "ng-primitives/form-field";

import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiAlert,
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiIconButton,
	UiInput
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";
import { type PasswordFormModel } from "./password-form.model";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 15;
const ONLY_ASCII_LETTERS_AND_DIGITS = /^[A-Za-z0-9]*$/;
const CHANGE_FAILED_MESSAGE =
	"No se pudo cambiar la contraseña. Inténtalo de nuevo.";

@Component({
	selector: "app-password-form",
	imports: [
		FormField,
		NgpDescription,
		NgpFormField,
		UiAlert,
		UiButton,
		UiFieldError,
		UiFieldLabel,
		UiIconButton,
		UiInput
	],
	templateUrl: "./password-form.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasswordForm {
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly passwordInput =
		viewChild.required<ElementRef<HTMLInputElement>>("passwordInput");
	private readonly repeatedInput =
		viewChild.required<ElementRef<HTMLInputElement>>("repeatedInput");

	protected readonly shownError = shownError;
	protected readonly user = this.auth.user;
	protected readonly isSaving = signal(false);
	protected readonly showPasswords = signal(false);
	protected readonly model = signal<PasswordFormModel>({
		password: "",
		repeated: ""
	});

	protected readonly passwordForm = form(this.model, path => {
		required(path.password, { message: "Escribe la contraseña nueva." });
		validate(path.password, ({ value }) => {
			const password = value();
			if (!password) {
				return null;
			}
			if (!ONLY_ASCII_LETTERS_AND_DIGITS.test(password)) {
				return {
					kind: "characters",
					message:
						"Usa solo letras sin tilde ni ñ y números, sin espacios ni símbolos."
				};
			}
			if (password.length < PASSWORD_MIN_LENGTH) {
				return {
					kind: "minLength",
					message: `Usa al menos ${PASSWORD_MIN_LENGTH} caracteres.`
				};
			}
			return password.length > PASSWORD_MAX_LENGTH
				? {
						kind: "maxLength",
						message: `Usa como máximo ${PASSWORD_MAX_LENGTH} caracteres.`
					}
				: null;
		});
		required(path.repeated, { message: "Repite la contraseña nueva." });
		validate(path.repeated, ({ value, valueOf }) =>
			value() && value() !== valueOf(path.password)
				? {
						kind: "mismatch",
						message: "Las contraseñas no coinciden."
					}
				: null
		);
	});

	protected togglePasswordsVisibility() {
		this.showPasswords.update(visible => !visible);
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.passwordForm().invalid()) {
			this.passwordForm().markAsTouched();
			this.focusFirstInvalidField();
			return;
		}
		this.isSaving.set(true);
		this.auth.changePassword(this.model().password).subscribe({
			error: (error: unknown) => {
				this.isSaving.set(false);
				reportHttpFailure(this.toast, error, CHANGE_FAILED_MESSAGE);
			}
		});
	}

	private focusFirstInvalidField() {
		const target = this.passwordForm.password().invalid()
			? this.passwordInput()
			: this.repeatedInput();
		target.nativeElement.focus();
	}
}
