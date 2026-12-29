import { HttpErrorResponse } from "@angular/common/http";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import {
	form,
	FormField,
	required,
	validate,
	type ValidationError
} from "@angular/forms/signals";
import { injectDialogRef } from "ng-primitives/dialog";
import { type Observable } from "rxjs";

import {
	type Contact,
	type CreateContactBody,
	type UpdateContactBody
} from "../../../../../core/models";
import { ContactsService } from "../../../../../core/services/contacts";
import { ToastService } from "../../../../../core/services/toast";
import { reportHttpFailure } from "../../../../../core/utils/http-failure";
import {
	UiButton,
	UiDialog,
	UiFieldError,
	UiFieldLabel,
	UiInput
} from "../../../../../shared/ui";
import { lacksLetterOrDigit } from "../../../../../shared/utils/description-rules";
import { isFullEmail } from "../../../../../shared/utils/email-rules";
import { shownError } from "../../../../../shared/utils/field-error";
import {
	type ContactEditorData,
	type ContactEditorResult,
	type ContactFormModel
} from "./contact-editor.model";

const TEXT_MAX_LENGTH = 80;
const NOT_FOUND_STATUS = 404;
const NAME_REQUIRED_MESSAGE = "Escribe el nombre del contacto.";
const EMAIL_INVALID_MESSAGE = "Escribe un email válido, como prici@correo.cl.";
const SAVE_FAILED_MESSAGE =
	"No se pudo guardar el contacto. Inténtalo de nuevo.";

function textProblem(text: string): ValidationError | null {
	if (text.length > TEXT_MAX_LENGTH) {
		return { kind: "length", message: "Usa como máximo 80 caracteres." };
	}
	return lacksLetterOrDigit(text)
		? { kind: "text", message: "Usa al menos una letra o un número." }
		: null;
}

function detailsOf({ name, alias, email }: ContactFormModel) {
	return {
		name: name.trim(),
		alias: alias.trim() || null,
		email: email.trim().toLowerCase() || null
	};
}

@Component({
	selector: "app-contact-editor",
	imports: [
		FormField,
		UiButton,
		UiDialog,
		UiFieldError,
		UiFieldLabel,
		UiInput
	],
	template: `
		<ui-dialog
			[heading]="contact ? 'Editar contacto' : 'Nuevo contacto'"
			size="sm"
			[dismissible]="!isSaving()"
			(closed)="dismiss()"
		>
			<form
				id="contact-editor-form"
				novalidate
				class="grid gap-[18px]"
				(submit)="onSubmit($event)"
			>
				<div>
					<label uiFieldLabel for="contact-name">Nombre</label>
					<input
						#nameInput
						uiInput
						id="contact-name"
						autocomplete="off"
						placeholder="Ej: Prici"
						[formField]="contactForm.name"
						[attr.aria-invalid]="
							shownError(contactForm.name()) ? true : null
						"
						[attr.aria-describedby]="
							shownError(contactForm.name())
								? 'contact-name-error'
								: 'contact-name-hint'
						"
					/>
					@if (shownError(contactForm.name()); as message) {
						<ui-field-error id="contact-name-error">{{
							message
						}}</ui-field-error>
					} @else {
						<p
							id="contact-name-hint"
							class="m-0 mt-1.5 text-xs text-fg-muted"
						>
							{{
								contact
									? "Cambia en todos los meses donde aparece."
									: "Solo lo ves tú. No recibe avisos ni necesita una cuenta."
							}}
						</p>
					}
				</div>
				<div>
					<label uiFieldLabel for="contact-alias"
						>Alias (opcional)</label
					>
					<input
						#aliasInput
						uiInput
						id="contact-alias"
						autocomplete="off"
						placeholder="Ej: La Pri"
						[formField]="contactForm.alias"
						[attr.aria-invalid]="
							shownError(contactForm.alias()) ? true : null
						"
						[attr.aria-describedby]="
							shownError(contactForm.alias())
								? 'contact-alias-error'
								: null
						"
					/>
					@if (shownError(contactForm.alias()); as message) {
						<ui-field-error id="contact-alias-error">{{
							message
						}}</ui-field-error>
					}
				</div>
				<div>
					<label uiFieldLabel for="contact-email"
						>Email (opcional)</label
					>
					<input
						#emailInput
						uiInput
						id="contact-email"
						type="email"
						autocomplete="off"
						placeholder="Ej: prici@correo.cl"
						[formField]="contactForm.email"
						[attr.aria-invalid]="
							shownError(contactForm.email()) ? true : null
						"
						[attr.aria-describedby]="
							shownError(contactForm.email())
								? 'contact-email-error'
								: contact?.sharedByEmail
									? 'contact-email-hint'
									: null
						"
					/>
					@if (shownError(contactForm.email()); as message) {
						<ui-field-error id="contact-email-error">{{
							message
						}}</ui-field-error>
					} @else if (contact?.sharedByEmail) {
						<p
							id="contact-email-hint"
							class="m-0 mt-1.5 text-xs text-fg-muted"
						>
							Compartes con quien entra a Arqueo con este email.
							Si lo cambias, dejas de compartir.
						</p>
					}
				</div>
			</form>

			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="dismiss()"
				>
					Cancelar
				</button>
				<button
					uiButton
					type="submit"
					form="contact-editor-form"
					[attr.aria-busy]="isSaving() || null"
				>
					{{
						isSaving()
							? "Guardando…"
							: contact
								? "Guardar cambios"
								: "Crear contacto"
					}}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ContactEditor {
	private readonly dialogRef = injectDialogRef<
		ContactEditorData,
		ContactEditorResult
	>();
	private readonly contacts = inject(ContactsService);
	private readonly toast = inject(ToastService);
	private readonly nameInput =
		viewChild.required<ElementRef<HTMLInputElement>>("nameInput");
	private readonly aliasInput =
		viewChild.required<ElementRef<HTMLInputElement>>("aliasInput");
	private readonly emailInput =
		viewChild.required<ElementRef<HTMLInputElement>>("emailInput");

	protected readonly shownError = shownError;
	protected readonly contact = this.dialogRef.data.contact;
	protected readonly isSaving = signal(false);
	protected readonly model = signal<ContactFormModel>({
		name: this.contact?.name ?? "",
		alias: this.contact?.alias ?? "",
		email: this.contact?.email ?? ""
	});

	protected readonly contactForm = form(this.model, path => {
		required(path.name, { message: NAME_REQUIRED_MESSAGE });
		validate(path.name, ({ value }) => {
			const name = value().trim();
			if (value() && !name) {
				return { kind: "name", message: NAME_REQUIRED_MESSAGE };
			}
			return textProblem(name);
		});
		validate(path.alias, ({ value }) => textProblem(value().trim()));
		validate(path.email, ({ value }) => {
			const email = value().trim();
			return email && !isFullEmail(email)
				? { kind: "email", message: EMAIL_INVALID_MESSAGE }
				: null;
		});
	});

	constructor() {
		afterNextRender({
			write: () => this.nameInput().nativeElement.focus()
		});
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.contactForm().invalid()) {
			this.contactForm().markAsTouched();
			this.focusFirstInvalid();
			return;
		}
		const contact = this.contact;
		if (!contact) {
			this.save(this.contacts.create(this.newContact()));
			return;
		}
		const changes = this.changesTo(contact);
		if (Object.keys(changes).length === 0) {
			this.close(false);
			return;
		}
		this.save(this.contacts.update(contact.id, changes));
	}

	protected dismiss() {
		if (this.isSaving()) {
			return;
		}
		this.close(false);
	}

	private newContact(): CreateContactBody {
		const { name, alias, email } = detailsOf(this.model());
		return { name, ...(alias && { alias }), ...(email && { email }) };
	}

	private changesTo(contact: Contact): UpdateContactBody {
		const { name, alias, email } = detailsOf(this.model());
		return {
			...(name !== contact.name && { name }),
			...(alias !== contact.alias && { alias }),
			...(email !== contact.email && { email })
		};
	}

	private focusFirstInvalid() {
		const { name, alias } = this.contactForm;
		const target = name().invalid()
			? this.nameInput()
			: alias().invalid()
				? this.aliasInput()
				: this.emailInput();
		target.nativeElement.focus();
	}

	private save(request: Observable<Contact>) {
		this.isSaving.set(true);
		request.subscribe({
			next: () => this.close(true),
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

	private close(changed: boolean) {
		this.dialogRef.close({ changed });
	}
}
