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
import { rxResource } from "@angular/core/rxjs-interop";
import {
	form,
	FormField,
	hidden,
	required,
	validate
} from "@angular/forms/signals";
import { injectDialogRef } from "ng-primitives/dialog";
import { NgpTooltipTrigger } from "ng-primitives/tooltip";
import { concat, EMPTY, type Observable } from "rxjs";

import {
	type Section,
	type SectionType,
	type Transaction
} from "../../../../core/models";
import { ToastService } from "../../../../core/services/toast";
import { apiErrorCode } from "../../../../core/utils/api-error";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiDialog,
	UiFieldError,
	UiFieldLabel,
	UiInput,
	UiSegmentedControl,
	type UiSegmentedOption,
	UiSwitch,
	UiTextarea,
	UiTooltip
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";
import { monthLabel, monthName } from "../../../../shared/utils/month-calendar";
import { injectContactChoices } from "../../inject-contact-choices";
import { SectionsService } from "../../sections";
import { shareValueError } from "../../share-choice";
import { TransactionsService } from "../../transactions";
import { ContactPicker } from "../contact-picker/contact-picker";
import {
	type SectionEditorData,
	type SectionEditorResult,
	type SectionFormModel,
	type SectionLink
} from "./section-editor.model";
import {
	createSectionBody,
	initialSectionModel,
	matchingCode,
	updateSectionBody,
	withDefaultContact,
	withShared
} from "./section-form";

const NOT_FOUND_STATUS = 404;
const CONTACT_NOT_FOUND_CODE = "CONTACT_NOT_FOUND";
const SAVE_FAILED_MESSAGE =
	"No se pudo guardar la sección. Inténtalo de nuevo.";
const REPEAT_EXISTING_FAILED_MESSAGE =
	"La sección se guardó, pero faltan asientos por repetir. Inténtalo de nuevo.";
const NEW_INCOME_HELP =
	"Es un grupo: el monto lo anotas después, como asiento.";

const NOTIFY_HELP =
	"Cuando añadas o borres un asiento, o cambies su monto, le llega la sección actualizada. Los cambios seguidos van en un solo correo.";

const NEW_SECTION_HEADINGS = {
	income: "Nueva sección de entrada",
	expense: "Nueva sección de salida"
} as const satisfies Record<SectionType, string>;

@Component({
	selector: "app-section-editor",
	imports: [
		ContactPicker,
		FormField,
		NgpTooltipTrigger,
		UiButton,
		UiDialog,
		UiFieldError,
		UiFieldLabel,
		UiInput,
		UiSegmentedControl,
		UiSwitch,
		UiTextarea,
		UiTooltip
	],
	templateUrl: "./section-editor.html",
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SectionEditor {
	private readonly dialogRef = injectDialogRef<
		SectionEditorData,
		SectionEditorResult
	>();
	private readonly sections = inject(SectionsService);
	private readonly toast = inject(ToastService);
	private readonly transactions = inject(TransactionsService);
	private readonly data = this.dialogRef.data;
	private changed = false;

	private readonly nameInput =
		viewChild.required<ElementRef<HTMLInputElement>>("nameInput");
	private readonly shareValueInput =
		viewChild<ElementRef<HTMLInputElement>>("shareValueInput");

	protected readonly shownError = shownError;
	protected readonly notifyHelp = NOTIFY_HELP;
	protected readonly editedSection: Section | null = this.data.section;
	protected readonly heading = this.editedSection
		? `Editar ${this.editedSection.name}`
		: NEW_SECTION_HEADINGS[this.data.type];
	protected readonly monthLabel = monthLabel(this.data.month);
	protected readonly contacts = injectContactChoices();
	protected readonly isSaving = signal(false);
	protected readonly link = signal<SectionLink>("connect");
	protected readonly model = signal<SectionFormModel>(
		initialSectionModel(this.data)
	);

	private readonly codes = rxResource({
		params: () => (this.editedSection ? undefined : true),
		stream: () => this.sections.codes()
	});

	protected readonly sectionForm = form(this.model, path => {
		required(path.name, { message: "Escribe el nombre de la sección." });
		validate(path.name, ({ value }) =>
			value() && !value().trim()
				? { kind: "name", message: "Escribe el nombre de la sección." }
				: null
		);
		hidden(path.shareValue, {
			when: ({ valueOf }) =>
				valueOf(path.type) === "income" || !valueOf(path.isShared)
		});
		validate(path.shareValue, ({ value }) => {
			const message = shareValueError("percent", value());
			return message ? { kind: "share", message } : null;
		});
	});

	protected readonly match = computed(() =>
		this.codes.hasValue()
			? matchingCode(
					this.model().name,
					this.codes.value(),
					this.data.sections
				)
			: null
	);

	protected readonly linkOptions = computed(
		(): readonly UiSegmentedOption<SectionLink>[] => [
			{
				value: "connect",
				label: `Conectar con ${this.match()?.name ?? ""}`
			},
			{ value: "separate", label: "Crear aparte" }
		]
	);

	protected readonly isIncome = computed(
		() => this.model().type === "income"
	);

	protected readonly typeLabel = computed(() =>
		this.isIncome() ? "Entrada" : "Salida"
	);

	protected readonly namePlaceholder = computed(() =>
		this.isIncome() ? "Ej: Trabajo" : "Ej: Hogar"
	);

	protected readonly subheading = computed(() =>
		this.isIncome() && !this.editedSection ? NEW_INCOME_HELP : ""
	);

	protected readonly offersAlreadyCounted = computed(
		() => !this.isIncome() || this.editedSection?.countsInTotal === false
	);

	protected readonly chosenContact = computed(() => {
		const { isShared, defaultContactId } = this.model();
		return this.isIncome() || isShared
			? (this.contacts.all()?.find(({ id }) => id === defaultContactId) ??
					null)
			: null;
	});

	protected readonly notifyObstacle = computed(() => {
		const contact = this.chosenContact();
		if (contact?.deletedAt) {
			return `${contact.name} está desactivado. Reactívalo para avisarle.`;
		}
		return contact && !contact.email
			? `${contact.name} no tiene un correo asignado. Agrégalo en sus datos para avisarle.`
			: "";
	});

	private readonly singleRows = this.data.rows.filter(
		({ sectionId, series }) =>
			sectionId === this.editedSection?.id && series === null
	);

	protected readonly offersRepeatExisting = computed(
		() => this.singleRows.length > 0 && this.model().recurringByDefault
	);

	protected readonly repeatExistingHint = this.describeSingleRows();

	constructor() {
		afterNextRender({
			write: () => this.nameInput().nativeElement.focus()
		});
	}

	protected chooseShared(isShared: boolean) {
		this.model.update(model => withShared(model, isShared));
	}

	protected chooseAlreadyCounted(value: boolean) {
		this.sectionForm.alreadyCounted().value.set(value);
	}

	protected chooseAutoPaid(value: boolean) {
		this.sectionForm.autoPaid().value.set(value);
	}

	protected chooseRecurringByDefault(value: boolean) {
		this.sectionForm.recurringByDefault().value.set(value);
	}

	protected chooseRepeatExisting(value: boolean) {
		this.sectionForm.repeatExisting().value.set(value);
	}

	protected chooseDefaultContact(contactId: string) {
		this.model.update(model => withDefaultContact(model, contactId));
	}

	protected chooseNotifyContact(value: boolean) {
		this.sectionForm.notifyContact().value.set(value);
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		if (this.sectionForm().invalid()) {
			this.sectionForm().markAsTouched();
			this.focusFirstInvalid();
			return;
		}
		const section = this.editedSection;
		if (!section) {
			this.save(
				this.sections.create(
					this.data.month,
					createSectionBody(this.model(), this.match(), this.link())
				)
			);
			return;
		}
		const body = updateSectionBody(this.model(), section);
		const sectionUpdate =
			Object.keys(body).length === 0
				? EMPTY
				: this.sections.update(this.data.month, section.id, body);
		this.save(
			sectionUpdate,
			this.offersRepeatExisting() && this.model().repeatExisting
				? this.singleRows
				: []
		);
	}

	protected dismiss() {
		if (this.isSaving()) {
			return;
		}
		this.close();
	}

	private describeSingleRows(): string {
		const name = monthName(this.data.month);
		const count = this.singleRows.length;
		return count === 1
			? `El asiento de ${name} que no se repite pasará a los meses que crees después.`
			: `Los ${count} asientos de ${name} que no se repiten pasarán a los meses que crees después.`;
	}

	private save(
		request: Observable<Section>,
		rowsToRepeat: readonly Transaction[] = []
	) {
		this.isSaving.set(true);
		const repetitions = rowsToRepeat.map(({ id }) =>
			this.transactions.update(this.data.month, id, { recurring: true })
		);
		concat(request, ...repetitions).subscribe({
			next: () => {
				this.changed = true;
			},
			complete: () => this.close(),
			error: (error: unknown) => {
				this.isSaving.set(false);
				reportHttpFailure(
					this.toast,
					error,
					this.changed
						? REPEAT_EXISTING_FAILED_MESSAGE
						: SAVE_FAILED_MESSAGE
				);
				if (apiErrorCode(error) === CONTACT_NOT_FOUND_CODE) {
					this.contacts.reload();
					return;
				}
				if (
					error instanceof HttpErrorResponse &&
					error.status === NOT_FOUND_STATUS
				) {
					this.changed = true;
					this.close();
				}
			}
		});
	}

	private close() {
		this.dialogRef.close({ changed: this.changed });
	}

	private focusFirstInvalid() {
		if (this.sectionForm.name().invalid()) {
			this.nameInput().nativeElement.focus();
		} else {
			this.shareValueInput()?.nativeElement.focus();
		}
	}
}
