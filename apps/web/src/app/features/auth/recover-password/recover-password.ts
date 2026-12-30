import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	type ElementRef,
	inject,
	Injector,
	signal,
	viewChild
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { form, FormField, required, validate } from "@angular/forms/signals";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

import { AuthService } from "../../../core/services/auth";
import { apiErrorBody, apiErrorCode } from "../../../core/utils/api-error";
import { errorMessage } from "../../../core/utils/error-messages";
import {
	UiAlert,
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiInput,
	UiPasswordRules
} from "../../../shared/ui";
import { shownError } from "../../../shared/utils/field-error";
import { matchRules, policyRules } from "../../../shared/utils/password-policy";
import { PASSWORD_RECOVERED_STATE } from "../password-recovered-state";
import { type RecoverPasswordModel } from "./recover-password.model";

const INVALID_PASSWORD_LINK = "INVALID_PASSWORD_LINK";
const EMPTY_FORM: RecoverPasswordModel = { password: "", repeated: "" };
const SAVE_FAILED_MESSAGE =
	"No pudimos guardar la contraseña. Inténtalo de nuevo en un momento.";

function isPasswordRejected(error: unknown): boolean {
	return (
		apiErrorBody(error)?.details?.some(
			({ field }) => field === "password"
		) ?? false
	);
}

@Component({
	selector: "app-recover-password",
	imports: [
		FormField,
		RouterLink,
		UiAlert,
		UiButton,
		UiFieldError,
		UiFieldLabel,
		UiInput,
		UiPasswordRules
	],
	templateUrl: "./recover-password.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class RecoverPassword {
	private readonly auth = inject(AuthService);
	private readonly router = inject(Router);
	private readonly injector = inject(Injector);
	private readonly destroyRef = inject(DestroyRef);
	private readonly title =
		viewChild.required<ElementRef<HTMLHeadingElement>>("title");
	private readonly passwordInput =
		viewChild<ElementRef<HTMLInputElement>>("passwordInput");
	private readonly repeatedInput =
		viewChild<ElementRef<HTMLInputElement>>("repeatedInput");

	private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
	private readonly token = computed(
		() => new URLSearchParams(this.fragment() ?? "").get("token") ?? ""
	);
	private readonly invalidToken = signal("");
	private readonly rejectedPassword = signal("");
	private readonly failure = signal({ password: "", message: "" });

	protected readonly shownError = shownError;
	protected readonly canUseLink = computed(
		() => this.token() !== this.invalidToken()
	);
	protected readonly heading = computed(() =>
		this.canUseLink()
			? "Elige una contraseña nueva"
			: "Este enlace ya no sirve"
	);
	protected readonly isSaving = signal(false);
	protected readonly showPasswords = signal(false);
	protected readonly model = signal(EMPTY_FORM);
	protected readonly policyRules = computed(() =>
		policyRules(this.model().password)
	);
	protected readonly matchRules = computed(() => {
		const { password, repeated } = this.model();
		return matchRules(password, repeated);
	});
	protected readonly visibleFailure = computed(() => {
		const failure = this.failure();
		return failure.password === this.model().password
			? failure.message
			: "";
	});

	protected readonly passwordForm = form(this.model, path => {
		required(path.password, { message: "Escribe la contraseña nueva." });
		validate(path.password, ({ value }) => {
			if (value() === "") {
				return null;
			}
			if (this.policyRules().some(({ isMet }) => !isMet)) {
				return {
					kind: "policy",
					message: "Revisa los requisitos que faltan."
				};
			}
			return value() === this.rejectedPassword()
				? {
						kind: "personal",
						message: "No puede tener tu nombre ni tu email."
					}
				: null;
		});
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
		this.save(this.token(), this.model().password);
	}

	private save(token: string, password: string) {
		this.isSaving.set(true);
		this.failure.set({ password: "", message: "" });
		this.auth.recoverPassword(token, password).subscribe({
			next: () =>
				this.router.navigate(["/login"], {
					replaceUrl: true,
					state: { [PASSWORD_RECOVERED_STATE]: true }
				}),
			error: (error: unknown) => {
				if (this.destroyRef.destroyed) {
					return;
				}
				this.isSaving.set(false);
				if (apiErrorCode(error) === INVALID_PASSWORD_LINK) {
					this.explainInvalidLink(token);
				} else if (isPasswordRejected(error)) {
					this.rejectedPassword.set(password);
					this.passwordForm.password().markAsTouched();
					this.passwordInput()?.nativeElement.focus();
				} else {
					this.failure.set({
						password,
						message: errorMessage(error, SAVE_FAILED_MESSAGE)
					});
				}
			}
		});
	}

	private explainInvalidLink(token: string) {
		this.invalidToken.set(token);
		this.model.set(EMPTY_FORM);
		this.passwordForm().reset();
		afterNextRender(
			{ write: () => this.title().nativeElement.focus() },
			{ injector: this.injector }
		);
	}

	private focusFirstInvalidField() {
		const target = this.passwordForm.password().invalid()
			? this.passwordInput()
			: this.repeatedInput();
		target?.nativeElement.focus();
	}
}
