import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, validate } from "@angular/forms/signals";
import { type Observable } from "rxjs";

import { type AccountChanges, type User } from "../../../../core/models";
import { AuthService } from "../../../../core/services/auth";
import { DialogService } from "../../../../core/services/dialog";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../../shared/ui";
import { isFullEmail } from "../../../../shared/utils/email-rules";
import { shownError } from "../../../../shared/utils/field-error";
import { ChangeEmailDialog } from "../change-email-dialog/change-email-dialog";
import {
	type ChangeEmailData,
	type ChangeEmailResult
} from "../change-email-dialog/change-email-dialog.model";
import { type ProfileFormModel } from "./profile-form.model";

const NAME_MAX_LENGTH = 80;
const NAME_SAVE_FAILED_MESSAGE =
	"No se pudo guardar tu nombre. Inténtalo de nuevo.";
const ACCOUNT_SAVE_FAILED_MESSAGE =
	"No se pudieron guardar tus datos. Inténtalo de nuevo.";

function normalizedEmail(text: string): string {
	return text.trim().toLowerCase();
}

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
	private readonly dialogs = inject(DialogService);
	private readonly nameInput =
		viewChild.required<ElementRef<HTMLInputElement>>("nameInput");
	private readonly emailInput =
		viewChild<ElementRef<HTMLInputElement>>("emailInput");

	protected readonly shownError = shownError;
	protected readonly user = this.auth.user;
	protected readonly isAdmin = this.auth.isAdmin;
	protected readonly saveLabel = computed(() =>
		this.isAdmin() ? "Guardar datos" : "Guardar nombre"
	);
	protected readonly isSaving = signal(false);
	protected readonly model = signal<ProfileFormModel>({
		name: this.user()?.name ?? "",
		email: this.user()?.email ?? ""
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
		validate(path.email, ({ value }) => {
			const email = normalizedEmail(value());
			if (!email) {
				return { kind: "required", message: "Escribe tu email." };
			}
			return isFullEmail(email)
				? null
				: {
						kind: "email",
						message: "Escribe un email válido, como ada@correo.cl."
					};
		});
	});

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.profileForm().invalid()) {
			this.profileForm().markAsTouched();
			this.focusFirstInvalidField();
			return;
		}
		const user = this.user();
		if (!user) {
			return;
		}
		const changes = this.changesFrom(user);
		if (changes.email !== undefined) {
			this.confirmEmailChange(user, changes.email, changes);
			return;
		}
		if (changes.name === undefined) {
			this.model.set({ name: user.name, email: user.email });
			this.toast.info("No hay cambios que guardar.");
			return;
		}
		this.save(
			this.auth.updateName(changes.name),
			"Guardamos tu nombre.",
			NAME_SAVE_FAILED_MESSAGE
		);
	}

	private changesFrom(user: User): AccountChanges {
		const name = this.model().name.trim();
		const email = normalizedEmail(this.model().email);
		return {
			...(name !== user.name && { name }),
			...(this.isAdmin() && email !== user.email && { email })
		};
	}

	private confirmEmailChange(
		user: User,
		newEmail: string,
		changes: AccountChanges
	) {
		this.dialogs
			.open<ChangeEmailData, ChangeEmailResult>(ChangeEmailDialog, {
				data: { currentEmail: user.email, newEmail }
			})
			.afterClosed.subscribe(result => {
				if (result?.confirmed && !this.isSaving()) {
					this.save(
						this.auth.updateOwnAccountAsAdmin(user, changes),
						"Guardamos tus datos.",
						ACCOUNT_SAVE_FAILED_MESSAGE
					);
				}
			});
	}

	private save(
		request: Observable<User>,
		savedMessage: string,
		failedMessage: string
	) {
		const submitted = this.model();
		this.isSaving.set(true);
		request.subscribe({
			next: user => {
				this.isSaving.set(false);
				this.model.update(current => ({
					name:
						current.name === submitted.name
							? user.name
							: current.name,
					email:
						current.email === submitted.email
							? user.email
							: current.email
				}));
				this.toast.success(savedMessage);
			},
			error: (error: unknown) => {
				this.isSaving.set(false);
				reportHttpFailure(this.toast, error, failedMessage);
			}
		});
	}

	private focusFirstInvalidField() {
		const target = this.profileForm.name().invalid()
			? this.nameInput()
			: this.emailInput();
		target?.nativeElement.focus();
	}
}
