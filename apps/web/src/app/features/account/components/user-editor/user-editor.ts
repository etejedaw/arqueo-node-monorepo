import { HttpErrorResponse } from "@angular/common/http";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { form, FormField, validate } from "@angular/forms/signals";
import { injectDialogRef } from "ng-primitives/dialog";
import { type Observable } from "rxjs";

import {
	type CreatedUser,
	type UpdateUserBody,
	type UserAccount
} from "../../../../core/models";
import { AuthService } from "../../../../core/services/auth";
import { ContactLinksService } from "../../../../core/services/contact-links";
import { ToastService } from "../../../../core/services/toast";
import { UsersService } from "../../../../core/services/users";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiAlert,
	UiButton,
	UiCheckbox,
	UiChipGroup,
	type UiChipOption,
	UiDialog,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../../shared/ui";
import { isFullEmail } from "../../../../shared/utils/email-rules";
import { shownError } from "../../../../shared/utils/field-error";
import { PasswordReveal } from "../password-reveal/password-reveal";
import {
	type LinkProgress,
	type UserEditorData,
	type UserEditorResult,
	type UserFormModel
} from "./user-editor.model";

const NAME_MAX_LENGTH = 80;
const NOT_FOUND_STATUS = 404;
const WITHOUT_CONTACT: UiChipOption = { value: "", label: "Ninguno" };
const EMPTY_FORM: UserFormModel = { name: "", email: "" };
const CREATE_FAILED_MESSAGE = "No se pudo crear la cuenta. Inténtalo de nuevo.";
const SAVE_FAILED_MESSAGE = "No se pudo guardar la cuenta. Inténtalo de nuevo.";

function characterCount(text: string): number {
	return [...text].length;
}

@Component({
	selector: "app-user-editor",
	imports: [
		FormField,
		PasswordReveal,
		UiAlert,
		UiButton,
		UiCheckbox,
		UiChipGroup,
		UiDialog,
		UiFieldError,
		UiFieldLabel,
		UiInput
	],
	templateUrl: "./user-editor.html",
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserEditor {
	private readonly dialogRef = injectDialogRef<
		UserEditorData,
		UserEditorResult
	>();
	private readonly users = inject(UsersService);
	private readonly links = inject(ContactLinksService);
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly nameInput =
		viewChild<ElementRef<HTMLInputElement>>("nameInput");
	private readonly emailInput =
		viewChild<ElementRef<HTMLInputElement>>("emailInput");
	private readonly linkableContacts = this.dialogRef.data.linkableContacts;
	private filledFromContact = EMPTY_FORM;
	private mayHaveChanged = false;

	protected readonly shownError = shownError;
	protected readonly user = this.dialogRef.data.user;
	protected readonly isOwnAccount = this.dialogRef.data.isOwnAccount;
	protected readonly contactOptions: readonly UiChipOption[] = [
		WITHOUT_CONTACT,
		...this.linkableContacts.map(({ id, name }) => ({
			value: id,
			label: name
		}))
	];
	protected readonly contactId = signal("");
	protected readonly chosenContact = computed(
		() =>
			this.linkableContacts.find(({ id }) => id === this.contactId()) ??
			null
	);
	protected readonly isAdmin = signal(this.user?.isAdmin ?? false);
	protected readonly isSaving = signal(false);
	protected readonly created = signal<CreatedUser | null>(null);
	protected readonly linkProgress = signal<LinkProgress | null>(null);
	protected readonly submitLabel = computed(() => {
		if (this.isSaving()) {
			return this.user ? "Guardando…" : "Creando…";
		}
		return this.user ? "Guardar cambios" : "Crear usuario";
	});
	protected readonly model = signal<UserFormModel>({
		name: this.user?.name ?? "",
		email: this.user?.email ?? ""
	});

	protected readonly userForm = form(this.model, path => {
		validate(path.name, ({ value }) => {
			const name = value().trim();
			if (!name) {
				return { kind: "required", message: "Escribe el nombre." };
			}
			return characterCount(name) > NAME_MAX_LENGTH
				? {
						kind: "length",
						message: `Usa como máximo ${NAME_MAX_LENGTH} caracteres.`
					}
				: null;
		});
		validate(path.email, ({ value }) => {
			const email = value().trim();
			if (!email) {
				return { kind: "required", message: "Escribe el email." };
			}
			return isFullEmail(email)
				? null
				: {
						kind: "email",
						message: "Escribe un email válido, como ana@correo.cl."
					};
		});
	});

	constructor() {
		afterNextRender({
			write: () => this.nameInput()?.nativeElement.focus()
		});
	}

	protected chooseContact([id = ""]: readonly string[]) {
		this.contactId.set(id);
		const contact = this.chosenContact();
		const suggested = {
			name: contact?.name ?? "",
			email: contact?.email ?? ""
		};
		const previous = this.filledFromContact;
		this.model.update(({ name, email }) => ({
			name:
				!name.trim() || name === previous.name ? suggested.name : name,
			email:
				!email.trim() || email === previous.email
					? suggested.email
					: email
		}));
		this.filledFromContact = suggested;
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.userForm().invalid()) {
			this.userForm().markAsTouched();
			this.focusFirstInvalid();
			return;
		}
		if (this.user) {
			this.update(this.user);
		} else {
			this.create();
		}
	}

	protected link() {
		const account = this.created();
		const contact = this.chosenContact();
		if (!account || !contact || this.linkProgress() === "linking") {
			return;
		}
		this.linkProgress.set("linking");
		this.links
			.link({ contactId: contact.id, userId: account.id })
			.subscribe({
				next: () => this.linkProgress.set("linked"),
				error: () => this.linkProgress.set("failed")
			});
	}

	protected finish() {
		if (this.linkProgress() !== "linking") {
			this.close(true);
		}
	}

	protected dismiss() {
		if (!this.isSaving()) {
			this.close(this.mayHaveChanged);
		}
	}

	private create() {
		this.isSaving.set(true);
		this.users
			.create({ ...this.details(), isAdmin: this.isAdmin() })
			.subscribe({
				next: account => {
					this.isSaving.set(false);
					this.created.set(account);
					this.link();
				},
				error: (error: unknown) => {
					this.isSaving.set(false);
					this.mayHaveChanged = true;
					reportHttpFailure(this.toast, error, CREATE_FAILED_MESSAGE);
				}
			});
	}

	private update(user: UserAccount) {
		const changes = this.changesTo(user);
		if (Object.keys(changes).length === 0) {
			this.close(false);
			return;
		}
		this.isSaving.set(true);
		this.requestUpdate(user, changes).subscribe({
			next: () => {
				this.toast.success("Guardamos los cambios.");
				this.close(true);
			},
			error: (error: unknown) => {
				this.isSaving.set(false);
				reportHttpFailure(this.toast, error, SAVE_FAILED_MESSAGE);
				if (
					error instanceof HttpErrorResponse &&
					error.status === NOT_FOUND_STATUS
				) {
					this.close(true);
				}
			}
		});
	}

	private requestUpdate(
		user: UserAccount,
		changes: UpdateUserBody
	): Observable<unknown> {
		const session = this.auth.user();
		return this.isOwnAccount && session
			? this.auth.updateOwnAccountAsAdmin(session, changes)
			: this.users.update(user.id, changes);
	}

	private details(): UserFormModel {
		const { name, email } = this.model();
		return { name: name.trim(), email: email.trim().toLowerCase() };
	}

	private changesTo(user: UserAccount): UpdateUserBody {
		const { name, email } = this.details();
		return {
			...(name !== user.name && { name }),
			...(email !== user.email && { email }),
			...(this.isAdmin() !== user.isAdmin && { isAdmin: this.isAdmin() })
		};
	}

	private focusFirstInvalid() {
		const target = this.userForm.name().invalid()
			? this.nameInput()
			: this.emailInput();
		target?.nativeElement.focus();
	}

	private close(changed: boolean) {
		this.dialogRef.close({ changed });
	}
}
