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
import { email, form, FormField, required } from "@angular/forms/signals";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/services/auth";
import { apiErrorCode } from "../../../core/utils/api-error";
import { errorMessage } from "../../../core/utils/error-messages";
import {
	UiAlert,
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../shared/ui";
import { shownError } from "../../../shared/utils/field-error";
import { type ForgotPasswordStep } from "./forgot-password.model";

const MAIL_DISABLED = "MAIL_DISABLED";
const REQUEST_FAILED_MESSAGE =
	"No pudimos pedir el enlace. Inténtalo de nuevo en un momento.";
const HEADINGS: Readonly<Record<ForgotPasswordStep, string>> = {
	form: "Recupera tu contraseña",
	sent: "Revisa tu correo",
	unavailable: "Pide ayuda para entrar"
};

@Component({
	selector: "app-forgot-password",
	imports: [
		FormField,
		RouterLink,
		UiAlert,
		UiButton,
		UiFieldError,
		UiFieldLabel,
		UiInput
	],
	templateUrl: "./forgot-password.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ForgotPassword {
	private readonly auth = inject(AuthService);
	private readonly injector = inject(Injector);
	private readonly destroyRef = inject(DestroyRef);
	private readonly title =
		viewChild.required<ElementRef<HTMLHeadingElement>>("title");
	private readonly emailInput =
		viewChild<ElementRef<HTMLInputElement>>("emailInput");

	private readonly failure = signal({ email: "", message: "" });

	protected readonly shownError = shownError;
	protected readonly step = signal<ForgotPasswordStep>("form");
	protected readonly heading = computed(() => HEADINGS[this.step()]);
	protected readonly isSubmitting = signal(false);
	protected readonly model = signal({ email: "" });
	protected readonly emailForm = form(this.model, path => {
		required(path.email, { message: "Ingresa tu email." });
		email(path.email, { message: "Ingresa un email válido." });
	});
	protected readonly visibleFailure = computed(() => {
		const failure = this.failure();
		return failure.email === this.model().email ? failure.message : "";
	});

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSubmitting()) {
			return;
		}
		if (this.emailForm().invalid()) {
			this.emailForm().markAsTouched();
			this.emailInput()?.nativeElement.focus();
			return;
		}

		const { email } = this.model();
		this.isSubmitting.set(true);
		this.failure.set({ email: "", message: "" });
		this.auth.requestPasswordLink(email).subscribe({
			next: () => this.goTo("sent"),
			error: (error: unknown) => {
				if (apiErrorCode(error) === MAIL_DISABLED) {
					this.goTo("unavailable");
					return;
				}
				this.isSubmitting.set(false);
				this.failure.set({
					email,
					message: errorMessage(error, REQUEST_FAILED_MESSAGE)
				});
			}
		});
	}

	protected goTo(step: ForgotPasswordStep) {
		if (this.destroyRef.destroyed) {
			return;
		}
		this.isSubmitting.set(false);
		this.step.set(step);
		afterNextRender(
			{ write: () => this.title().nativeElement.focus() },
			{ injector: this.injector }
		);
	}
}
