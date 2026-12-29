import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	inject,
	output,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, required, validate } from "@angular/forms/signals";

import { AuthService } from "../../../../core/services/auth";
import { ToastService } from "../../../../core/services/toast";
import { apiErrorBody } from "../../../../core/utils/api-error";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";
import {
	containsPersonalData,
	DIGIT,
	LOWERCASE_LETTER,
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	passwordLength,
	SYMBOL,
	UPPERCASE_LETTER
} from "../../password-policy";
import { PasswordRules } from "../password-rules/password-rules";
import { type PasswordRule } from "../password-rules/password-rules.model";
import { type PasswordFormModel } from "./password-form.model";

const CURRENT_PASSWORD_INCORRECT = "CURRENT_PASSWORD_INCORRECT";
const EMPTY_FORM: PasswordFormModel = {
	current: "",
	password: "",
	repeated: ""
};
const CHANGE_FAILED_MESSAGE =
	"No se pudo cambiar la contraseña. Inténtalo de nuevo.";

@Component({
	selector: "app-password-form",
	imports: [
		FormField,
		PasswordRules,
		UiButton,
		UiFieldError,
		UiFieldLabel,
		UiInput
	],
	templateUrl: "./password-form.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasswordForm {
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly currentInput =
		viewChild.required<ElementRef<HTMLInputElement>>("currentInput");
	private readonly passwordInput =
		viewChild.required<ElementRef<HTMLInputElement>>("passwordInput");
	private readonly repeatedInput =
		viewChild.required<ElementRef<HTMLInputElement>>("repeatedInput");

	private readonly rejectedCurrent = signal<string | null>(null);

	readonly changed = output();

	protected readonly shownError = shownError;
	protected readonly user = this.auth.user;
	protected readonly isSaving = signal(false);
	protected readonly showPasswords = signal(false);
	protected readonly visibilityLabel = computed(() =>
		this.showPasswords() ? "Ocultar contraseñas" : "Mostrar contraseñas"
	);
	protected readonly model = signal<PasswordFormModel>(EMPTY_FORM);
	protected readonly policyRules = computed<PasswordRule[]>(() => {
		const { password } = this.model();
		const length = passwordLength(password);
		const user = this.user();
		return [
			{
				label: `Entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`,
				isMet:
					length >= PASSWORD_MIN_LENGTH &&
					length <= PASSWORD_MAX_LENGTH
			},
			{
				label: "Una mayúscula y una minúscula",
				isMet:
					UPPERCASE_LETTER.test(password) &&
					LOWERCASE_LETTER.test(password)
			},
			{ label: "Un número", isMet: DIGIT.test(password) },
			{
				label: "Un símbolo, como - ! # o ?",
				isMet: SYMBOL.test(password)
			},
			{
				label: "Sin tu nombre ni tu email",
				isMet:
					password !== "" &&
					!(user && containsPersonalData(password, user))
			}
		];
	});
	protected readonly matchRules = computed<PasswordRule[]>(() => {
		const { password, repeated } = this.model();
		return [
			{
				label: "Las dos contraseñas coinciden",
				isMet: password !== "" && password === repeated
			}
		];
	});

	protected readonly passwordForm = form(this.model, path => {
		required(path.current, { message: "Escribe tu contraseña actual." });
		validate(path.current, ({ value }) =>
			value() !== "" && value() === this.rejectedCurrent()
				? {
						kind: "rejected",
						message: "Esa no es tu contraseña actual."
					}
				: null
		);
		required(path.password, { message: "Escribe la contraseña nueva." });
		validate(path.password, ({ value }) =>
			value() !== "" && this.policyRules().some(({ isMet }) => !isMet)
				? {
						kind: "policy",
						message: "Revisa los requisitos que faltan."
					}
				: null
		);
		required(path.repeated, { message: "Confirma la contraseña nueva." });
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
		this.save(this.model());
	}

	private save({ current, password }: PasswordFormModel) {
		this.isSaving.set(true);
		this.auth.changePassword(current, password).subscribe({
			next: () => {
				this.isSaving.set(false);
				this.rejectedCurrent.set(null);
				this.showPasswords.set(false);
				this.passwordForm().reset(EMPTY_FORM);
				this.toast.success(
					"Cambiaste tu contraseña y cerramos tus otras sesiones."
				);
				this.changed.emit();
			},
			error: (error: unknown) => {
				this.isSaving.set(false);
				if (apiErrorBody(error)?.code === CURRENT_PASSWORD_INCORRECT) {
					this.rejectedCurrent.set(current);
					this.passwordForm.current().markAsTouched();
					this.currentInput().nativeElement.focus();
					return;
				}
				reportHttpFailure(this.toast, error, CHANGE_FAILED_MESSAGE);
			}
		});
	}

	private focusFirstInvalidField() {
		const target = this.passwordForm.current().invalid()
			? this.currentInput()
			: this.passwordForm.password().invalid()
				? this.passwordInput()
				: this.repeatedInput();
		target.nativeElement.focus();
	}
}
