import { HttpErrorResponse } from "@angular/common/http";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	linkedSignal,
	signal,
	viewChild
} from "@angular/core";
import {
	form,
	FormField,
	maxLength,
	required,
	validate
} from "@angular/forms/signals";
import { injectDialogRef } from "ng-primitives/dialog";
import { concatMap, from, type Observable, tap } from "rxjs";

import {
	type CreateTransactionItemBody,
	type PropagatedTransaction,
	type Propagation,
	type Section,
	type SectionType,
	type ShareType,
	type Transaction,
	type TransactionItem,
	type TransactionScope
} from "../../../../core/models";
import { ToastService } from "../../../../core/services/toast";
import { apiErrorCode } from "../../../../core/utils/api-error";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import {
	UiButton,
	UiChipGroup,
	type UiChipOption,
	UiDatePicker,
	UiDialog,
	UiFieldError,
	UiFieldLabel,
	UiInput,
	UiSegmentedControl,
	type UiSegmentedOption,
	UiSwitch,
	UiTextarea
} from "../../../../shared/ui";
import {
	formatAmountText,
	parseAmountText,
	parseCountText
} from "../../../../shared/utils/amount-text";
import {
	DESCRIPTION_MAX_LENGTH,
	lacksLetterOrDigit
} from "../../../../shared/utils/description-rules";
import { shownError } from "../../../../shared/utils/field-error";
import { ItemDatePipe } from "../../../../shared/utils/item-date-pipe";
import { formatMoney } from "../../../../shared/utils/money";
import { AlwaysVisibleMoneyPipe } from "../../../../shared/utils/money-pipe";
import {
	defaultDayIn,
	monthLabel
} from "../../../../shared/utils/month-calendar";
import { injectContactChoices } from "../../inject-contact-choices";
import { propagationNotice } from "../../propagation-notice";
import { leavesRest, previewShare, shareValueError } from "../../share-choice";
import { TransactionItemsService } from "../../transaction-items";
import { TransactionsService } from "../../transactions";
import { ContactPicker } from "../contact-picker/contact-picker";
import { IncomeOutcome } from "../income-outcome/income-outcome";
import { type IncomeParts } from "../income-outcome/income-outcome.model";
import { IncomeShareValue } from "../income-share-value/income-share-value";
import { ItemForm } from "../item-form/item-form";
import { expenseOutcome } from "./expense-outcome";
import {
	type EditedItem,
	type RowAmountSource,
	type RowEditorData,
	type RowEditorResult,
	type RowFormModel,
	type RowOwnership,
	type RowRepeat,
	type RowShareMode
} from "./row-editor.model";
import {
	changesDebtor,
	createBody,
	draftItem,
	incomeModel,
	initialRowModel,
	itemBody,
	shareTypeOf,
	updateBody
} from "./row-form";

const NOTES_MAX_LENGTH = 2000;
const NOT_FOUND_STATUS = 404;
const CONTACT_NOT_FOUND_CODE = "CONTACT_NOT_FOUND";
const SAVE_FAILED_MESSAGE =
	"No se pudo guardar el asiento. Inténtalo de nuevo.";
const ITEMS_FAILED_MESSAGE =
	"El asiento se creó, pero faltan ítems por guardar. Inténtalo de nuevo.";
const ITEM_FAILED_MESSAGE = "No se pudo guardar el ítem. Inténtalo de nuevo.";

const AMOUNT_SOURCE_OPTIONS: readonly UiSegmentedOption<RowAmountSource>[] = [
	{ value: "single", label: "Un solo monto" },
	{ value: "items", label: "Suma de ítems" }
];

const PENDING_EXPENSE_OUTCOME =
	"Lo que no es mi parte se suma a su resumen del mes.";

const DEFAULT_INCOME_UNIT: ShareType = "percent";

const OWNERSHIP_OPTIONS: readonly (UiChipOption & { value: RowOwnership })[] = [
	{ value: "whole", label: "Sí, todo" },
	{ value: "shared", label: "No, una parte es de otra persona" }
];

const REPEAT_OPTIONS: readonly UiSegmentedOption<RowRepeat>[] = [
	{ value: "once", label: "Una vez" },
	{ value: "monthly", label: "Repetir cada mes" },
	{ value: "installments", label: "En cuotas" }
];

const START_REPEATING_QUESTION =
	"¿Se anota también en los meses siguientes ya creados?";

const SCOPE_OPTIONS: readonly UiSegmentedOption<TransactionScope>[] = [
	{ value: "this", label: "Solo este mes" },
	{ value: "following", label: "Este y los siguientes" }
];

function shareLabelOf(section: Section | undefined): string {
	if (!section) {
		return "La de la sección";
	}
	return `La de la sección (${section.shareValue}%)`;
}

@Component({
	selector: "app-row-editor",
	imports: [
		ContactPicker,
		FormField,
		IncomeOutcome,
		IncomeShareValue,
		ItemDatePipe,
		ItemForm,
		AlwaysVisibleMoneyPipe,
		UiButton,
		UiChipGroup,
		UiDatePicker,
		UiDialog,
		UiFieldError,
		UiFieldLabel,
		UiInput,
		UiSegmentedControl,
		UiSwitch,
		UiTextarea
	],
	templateUrl: "./row-editor.html",
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class RowEditor {
	private readonly dialogRef = injectDialogRef<
		RowEditorData,
		RowEditorResult
	>();
	private readonly transactions = inject(TransactionsService);
	private readonly items = inject(TransactionItemsService);
	private readonly toast = inject(ToastService);
	private readonly injector = inject(Injector);
	private readonly data = this.dialogRef.data;
	private changed = false;
	private addedToSectionId: string | undefined;
	private repeatTouched = false;
	private nextDraftId = 0;

	private readonly amountInput =
		viewChild<ElementRef<HTMLInputElement>>("amountInput");
	private readonly descriptionInput =
		viewChild.required<ElementRef<HTMLInputElement>>("descriptionInput");
	private readonly shareValueInput =
		viewChild<ElementRef<HTMLInputElement>>("shareValueInput");
	private readonly incomeShareValue = viewChild(IncomeShareValue);
	private readonly itemForm = viewChild(ItemForm);
	private readonly deleteButton = viewChild("deleteButton", {
		read: ElementRef<HTMLButtonElement>
	});
	private readonly confirmDeleteButton = viewChild("confirmDeleteButton", {
		read: ElementRef<HTMLButtonElement>
	});
	private readonly installmentNumberInput = viewChild<
		ElementRef<HTMLInputElement>
	>("installmentNumberInput");

	private readonly debtorAmountInput =
		viewChild<ElementRef<HTMLInputElement>>("debtorAmountInput");
	private readonly debtorFields =
		viewChild<ElementRef<HTMLFieldSetElement>>("debtorFields");

	protected readonly shownError = shownError;
	protected readonly amountSourceOptions = AMOUNT_SOURCE_OPTIONS;
	protected readonly ownershipOptions = OWNERSHIP_OPTIONS;
	protected readonly repeatOptions = REPEAT_OPTIONS;
	protected readonly scopeOptions = SCOPE_OPTIONS;
	protected readonly fixedSection = this.data.row
		? undefined
		: this.data.sections.find(({ id }) => id === this.data.sectionId);
	protected readonly monthLabel = monthLabel(this.data.month);
	protected readonly row = signal<Transaction | null>(this.data.row);
	protected readonly isEditing = computed(() => this.row() !== null);
	protected readonly canSetRepeat = computed(() => !this.row()?.series);
	protected readonly amountSource = signal<RowAmountSource>("single");
	protected readonly startsWithItems = computed(
		() => this.amountSource() === "items"
	);
	private readonly drafts = signal<readonly TransactionItem[]>([]);
	protected readonly contacts = injectContactChoices();
	protected readonly isSaving = signal(false);
	protected readonly confirmingDelete = signal(false);
	protected readonly scope = signal<TransactionScope>("this");
	protected readonly editedItem = signal<EditedItem>(null);
	protected readonly itemBusy = signal(false);
	protected readonly model = signal<RowFormModel>(initialRowModel(this.data));
	protected readonly defaultItemDate = defaultDayIn(this.data.month);

	private readonly pendingItems = computed(() =>
		this.startsWithItems() ? this.drafts() : []
	);

	protected readonly shownItems = computed(() => [
		...(this.row()?.items ?? []),
		...this.pendingItems()
	]);

	protected readonly hasItems = computed(() => this.shownItems().length > 0);

	protected readonly amountFromItems = computed(
		() => this.hasItems() || (this.startsWithItems() && !this.isEditing())
	);

	private readonly startsFromZero = computed(
		() => this.row()?.amount === 0 && !parseAmountText(this.model().amount)
	);

	protected readonly offersItems = computed(
		() =>
			this.hasItems() ||
			this.startsWithItems() ||
			this.editedItem() !== null ||
			this.startsFromZero()
	);

	protected readonly itemsAmount = computed(() =>
		this.pendingItems().reduce(
			(total, item) => total + item.amount,
			this.row()?.amount ?? 0
		)
	);

	private readonly itemsShare = computed(() =>
		this.shownItems().reduce((total, item) => total + item.myShare, 0)
	);

	protected readonly rowForm = form(this.model, path => {
		required(path.amount, {
			message: "Escribe el monto.",
			when: () => !this.amountFromItems()
		});
		validate(path.amount, ({ value }) =>
			!this.amountFromItems() &&
			value() &&
			parseAmountText(value()) === null
				? {
						kind: "amount",
						message:
							"Escribe un monto entero en pesos, sin decimales."
					}
				: null
		);
		required(path.description, { message: "Escribe una descripción." });
		maxLength(path.description, DESCRIPTION_MAX_LENGTH, {
			message: "Usa como máximo 200 caracteres."
		});
		validate(path.description, ({ value }) =>
			lacksLetterOrDigit(value())
				? {
						kind: "text",
						message: "Usa al menos una letra o un número."
					}
				: null
		);
		required(path.sectionId, { message: "Elige una sección." });
		validate(path.shareValue, ({ value, valueOf }) => {
			if (this.amountFromItems()) {
				return null;
			}
			const message = shareValueError(
				shareTypeOf(valueOf(path.shareMode)),
				value()
			);
			return message ? { kind: "share", message } : null;
		});
		validate(path.installmentNumber, ({ value, valueOf }) => {
			if (
				!this.canSetRepeat() ||
				valueOf(path.repeat) !== "installments"
			) {
				return null;
			}
			const number = parseCountText(value());
			const total = parseCountText(valueOf(path.installmentTotal));
			if (number === null || number < 1) {
				return {
					kind: "installment",
					message: "Escribe el número de la cuota, desde 1."
				};
			}
			if (total !== null && number > total) {
				return {
					kind: "installment",
					message: "La cuota no puede pasar del total."
				};
			}
			return null;
		});
		validate(path.installmentTotal, ({ value, valueOf }) => {
			if (
				!this.canSetRepeat() ||
				valueOf(path.repeat) !== "installments"
			) {
				return null;
			}
			const total = parseCountText(value());
			return total === null || total < 1
				? {
						kind: "installment",
						message: "Escribe cuántas cuotas son en total."
					}
				: null;
		});
		validate(path.debtorContactId, ({ value }) =>
			this.sendsDebtor() && !value()
				? {
						kind: "debtor",
						message: "Elige quién devuelve parte de la cuota."
					}
				: null
		);
		validate(path.debtorAmount, ({ value }) =>
			this.sendsDebtor() && (parseAmountText(value()) ?? 0) <= 0
				? {
						kind: "debtor",
						message:
							"Escribe un monto entero en pesos, mayor que 0."
					}
				: null
		);
		validate(path.debtorSectionId, ({ value }) =>
			this.sendsDebtor() && !value()
				? {
						kind: "debtor",
						message: "Elige una sección de entrada."
					}
				: null
		);
		maxLength(path.notes, NOTES_MAX_LENGTH, {
			message: "Usa como máximo 2000 caracteres."
		});
	});

	protected readonly selectedSection = computed(() =>
		this.data.sections.find(
			section => section.id === this.model().sectionId
		)
	);

	private readonly isExpense = computed(
		() => this.selectedSection()?.type === "expense"
	);

	protected readonly isIncome = computed(
		() => this.selectedSection()?.type === "income"
	);

	private readonly wasIncome = this.data.sections.some(
		({ id, type }) => id === this.data.row?.sectionId && type === "income"
	);

	protected readonly incomeShareFromItems = computed(
		() => this.isIncome() && this.amountFromItems()
	);

	private readonly shareType = computed(() =>
		shareTypeOf(this.model().shareMode)
	);

	protected readonly ownership = computed((): RowOwnership =>
		this.shareType() === null ? "whole" : "shared"
	);

	protected readonly incomeUnit = linkedSignal<ShareType | null, ShareType>({
		source: this.shareType,
		computation: (type, previous) =>
			type ?? previous?.value ?? DEFAULT_INCOME_UNIT
	});

	private readonly hasRest = computed(() => {
		if (this.hasItems()) {
			return this.shownItems().some(item => item.myShare !== item.amount);
		}
		if (this.amountFromItems()) {
			return false;
		}
		const { shareMode, shareValue } = this.model();
		if (shareMode !== "section") {
			return leavesRest(shareMode, shareValue);
		}
		const section = this.selectedSection();
		return !!section && leavesRest("percent", String(section.shareValue));
	});

	protected readonly offersSplit = computed(
		() =>
			this.isExpense() &&
			(this.startsWithItems() ||
				this.hasRest() ||
				this.model().splitContactId !== "" ||
				!!this.row()?.splitContactId)
	);

	protected readonly offersOwner = computed(
		() => this.isExpense() && !!this.row()?.contactId
	);

	protected readonly expenseOutcomeText = computed(() => {
		const amount = this.amountFromItems()
			? this.itemsAmount()
			: parseAmountText(this.model().amount);
		const myShare = this.expenseShare(amount ?? 0);
		if (!amount || myShare === null) {
			return PENDING_EXPENSE_OUTCOME;
		}
		const { contactId, splitContactId } = this.model();
		const ownerId = this.offersOwner() ? contactId : "";
		const restContactId =
			splitContactId || (this.selectedSection()?.defaultContactId ?? "");
		return expenseOutcome({
			amount,
			myShare,
			ownerId,
			ownerName: this.contacts.nameOf(ownerId),
			restContactId,
			restContactName: this.contacts.nameOf(restContactId)
		});
	});

	protected readonly offersRestOwner = computed(() => {
		if (!this.isIncome()) {
			return false;
		}
		return this.amountFromItems()
			? this.hasRest() ||
					this.model().splitContactId !== "" ||
					!!this.row()?.splitContactId
			: this.shareType() !== null;
	});

	protected readonly restOwnerName = computed(() =>
		this.contacts.nameOf(this.model().splitContactId)
	);

	protected readonly incomeParts = computed((): IncomeParts | null => {
		const amount = this.amountFromItems()
			? this.itemsAmount()
			: parseAmountText(this.model().amount);
		const myShare = this.amountFromItems()
			? this.itemsShare()
			: previewShare(
					amount ?? 0,
					this.shareType(),
					this.model().shareValue
				);
		if (amount === null || myShare === null) {
			return null;
		}
		const { contactId, splitContactId } = this.model();
		const debtorId =
			contactId || (this.selectedSection()?.defaultContactId ?? "");
		return {
			amount,
			myShare,
			debtorId,
			debtorName: this.contacts.nameOf(debtorId),
			restOwnerId: this.offersRestOwner() ? splitContactId : "",
			restOwnerName: this.restOwnerName()
		};
	});

	protected readonly incomePendingText = computed(() =>
		parseAmountText(this.model().amount) === null
			? "Escribe el monto para ver cómo queda."
			: "Escribe tu parte para ver cómo queda."
	);

	protected readonly restOwnerLabel = computed(() => {
		const parts = this.incomeParts();
		const rest = parts ? parts.amount - parts.myShare : 0;
		return rest === 0
			? "Lo demás es de"
			: `Los otros ${formatMoney(rest)} son de`;
	});

	private readonly inheritedContactLabel = computed(() => {
		const inheritedId = this.selectedSection()?.defaultContactId;
		if (!inheritedId) {
			return null;
		}
		const name = this.contacts.nameOf(inheritedId);
		return name ? `${name}, como la sección` : "El de la sección";
	});

	protected readonly inheritedSplitLabel = computed(
		() => this.inheritedContactLabel() ?? "Nadie, como la sección"
	);

	protected readonly inheritedDebtorLabel = computed(
		() => this.inheritedContactLabel() ?? "Nadie"
	);

	protected readonly offersDebtor = computed(() => {
		const row = this.row();
		if (row?.debtor) {
			return true;
		}
		const isInstallment = this.canSetRepeat()
			? this.model().repeat === "installments"
			: !!row?.installment;
		return isInstallment && this.isExpense();
	});

	private readonly submittedModel = computed((): RowFormModel => {
		const splitsPendingItems =
			this.pendingItems().length > 0 && this.hasRest();
		const model =
			this.isIncome() && !splitsPendingItems
				? incomeModel(this.model(), this.row(), this.wasIncome)
				: this.model();
		return {
			...model,
			contactId:
				this.isIncome() || this.offersOwner() ? model.contactId : "",
			hasDebtor: model.hasDebtor && this.offersDebtor()
		};
	});

	private readonly sendsDebtor = computed(() => {
		const model = this.submittedModel();
		return model.hasDebtor && changesDebtor(model, this.row());
	});

	protected readonly debtorHint = computed(() => {
		const { hasDebtor, description, debtorContactId } = this.model();
		const name = this.contacts.nameOf(debtorContactId);
		if (!hasDebtor || !name || !description.trim()) {
			return "Se anota como una entrada aparte, con el mismo número de cuota.";
		}
		return `Se anota como la entrada “${description.trim()} ${name}”, con el mismo número de cuota.`;
	});

	protected readonly shareOptions = computed(
		(): readonly UiSegmentedOption<RowShareMode>[] => [
			{ value: "section", label: shareLabelOf(this.selectedSection()) },
			{ value: "percent", label: "Porcentaje" },
			{ value: "fixed", label: "Monto fijo" }
		]
	);

	protected readonly expenseOptions = this.sectionOptions("expense");
	protected readonly incomeOptions = this.sectionOptions("income");

	protected readonly amountHint = computed(() => {
		if (this.hasItems()) {
			const count = this.shownItems().length;
			return count === 1
				? "Es la suma de su ítem."
				: `Es la suma de sus ${count} ítems.`;
		}
		if (this.amountFromItems()) {
			return "Se suma solo con los ítems que agregues.";
		}
		const amount = parseAmountText(this.model().amount);
		return amount === null
			? "Entero en pesos, sin decimales."
			: formatMoney(amount);
	});

	protected readonly scopeQuestion = computed(() => {
		const row = this.row();
		if (!row) {
			return null;
		}
		if (!row.series) {
			return this.model().repeat === "once"
				? null
				: START_REPEATING_QUESTION;
		}
		if (row.installment) {
			return `Es la cuota ${row.installment.number} de ${row.installment.total}. ¿El cambio aplica solo a este mes o también a las cuotas siguientes ya creadas?`;
		}
		return "Este asiento se repite cada mes. ¿El cambio aplica solo a este mes o también a los meses siguientes ya creados?";
	});

	protected readonly stopRepeatingLabel = computed(() =>
		this.row()?.series?.kind === "installment"
			? "Cortar las cuotas aquí"
			: "Dejar de repetir"
	);
	protected readonly stopRepeatingHint = computed(() =>
		this.row()?.series?.kind === "installment"
			? "Se borran las cuotas de los meses siguientes."
			: "Se borran los asientos de esta serie en los meses siguientes."
	);

	protected readonly canStopRepeating = computed(() => {
		const series = this.row()?.series;
		return !!series && series.endedAt === null;
	});

	protected readonly deleteQuestion = computed(() =>
		this.row()?.series && this.scope() === "following"
			? "¿Eliminar este asiento y los de los meses siguientes?"
			: "¿Eliminar este asiento?"
	);

	constructor() {
		afterNextRender({
			write: () => {
				const target = this.isEditing()
					? this.descriptionInput()
					: this.amountInput();
				target?.nativeElement.focus();
			}
		});
	}

	private expenseShare(amount: number): number | null {
		if (this.amountFromItems()) {
			return this.itemsShare();
		}
		const { shareMode, shareValue } = this.model();
		const section = this.selectedSection();
		return shareMode === "section" && section
			? previewShare(amount, "percent", String(section.shareValue))
			: previewShare(amount, shareTypeOf(shareMode), shareValue);
	}

	protected sectionValue(type: SectionType): readonly string[] {
		const section = this.selectedSection();
		return section?.type === type ? [section.id] : [];
	}

	protected chooseSection(values: readonly string[]) {
		const sectionId = values[0];
		if (!sectionId) {
			return;
		}
		this.rowForm.sectionId().value.set(sectionId);
		this.rowForm.sectionId().markAsTouched();
		if (!this.isEditing() && !this.repeatTouched) {
			const section = this.selectedSection();
			this.rowForm
				.repeat()
				.value.set(section?.recurringByDefault ? "monthly" : "once");
		}
	}

	protected chooseAmountSource(source: RowAmountSource) {
		this.amountSource.set(source);
		this.editedItem.set(null);
		if (source === "items") {
			this.rowForm.amount().value.set("");
			this.rowForm.shareMode().value.set("section");
			this.rowForm.shareValue().value.set("");
		}
	}

	protected chooseShareMode(mode: RowShareMode) {
		this.rowForm.shareMode().value.set(mode);
	}

	protected chooseOwnership([ownership]: readonly string[]) {
		this.chooseShareMode(
			ownership === "shared" ? this.incomeUnit() : "section"
		);
	}

	protected chooseRepeat(repeat: RowRepeat) {
		this.repeatTouched = true;
		this.rowForm.repeat().value.set(repeat);
	}

	protected chooseContact(contactId: string) {
		this.rowForm.contactId().value.set(contactId);
	}

	protected chooseSplitContact(contactId: string) {
		this.rowForm.splitContactId().value.set(contactId);
	}

	protected chooseHasDebtor(hasDebtor: boolean) {
		this.rowForm.hasDebtor().value.set(hasDebtor);
	}

	protected chooseDebtorContact(contactId: string) {
		this.rowForm.debtorContactId().value.set(contactId);
	}

	protected chooseDebtorSection([sectionId]: readonly string[]) {
		this.rowForm.debtorSectionId().value.set(sectionId);
	}

	protected chooseStopRepeating(stop: boolean) {
		this.rowForm.stopRepeating().value.set(stop);
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		const savesItems =
			this.pendingItems().length > 0 ||
			(this.startsWithItems() && !this.isEditing());
		if (
			this.isSaving() ||
			this.itemBusy() ||
			(this.editedItem() !== null && !savesItems)
		) {
			return;
		}
		if (this.rowForm().invalid()) {
			this.rowForm().markAsTouched();
			this.focusFirstInvalid();
			return;
		}
		if (savesItems && !this.keepOpenItem()) {
			return;
		}
		const row = this.row();
		if (row && savesItems) {
			this.savePendingItems(row);
		} else if (row) {
			this.update(row);
		} else {
			this.create();
		}
	}

	protected askDelete() {
		this.confirmingDelete.set(true);
		this.focusAfterRender(() => this.confirmDeleteButton());
	}

	protected keepRow() {
		this.confirmingDelete.set(false);
		this.focusAfterRender(() => this.deleteButton());
	}

	protected deleteRow() {
		const row = this.row();
		if (!row || this.isSaving()) {
			return;
		}
		this.isSaving.set(true);
		this.transactions
			.remove(this.data.month, row.id, this.scope())
			.subscribe({
				next: propagation => {
					this.warnUnchangedMonths(propagation);
					this.changed = true;
					this.close();
				},
				error: (error: unknown) => this.failSaving(error)
			});
	}

	protected editItem(item: TransactionItem) {
		this.editedItem.set(item);
	}

	protected addItem() {
		this.editedItem.set("new");
	}

	protected stopEditingItem() {
		this.editedItem.set(null);
	}

	protected saveItem(body: CreateTransactionItemBody) {
		const row = this.row();
		const edited = this.editedItem();
		if (edited === null || this.itemBusy()) {
			return;
		}
		if (!row || (edited !== "new" && this.isDraft(edited))) {
			this.keepDraft(edited, body);
			return;
		}
		this.itemBusy.set(true);
		const request =
			edited === "new"
				? this.items.create(this.data.month, row.id, body)
				: this.items.update(this.data.month, row.id, edited.id, body);
		request.subscribe({
			next: updated => this.applyItemChange(updated),
			error: (error: unknown) => this.failItem(error)
		});
	}

	protected removeItem() {
		const row = this.row();
		const edited = this.editedItem();
		if (edited === null || edited === "new" || this.itemBusy()) {
			return;
		}
		if (!row || this.isDraft(edited)) {
			this.dropDraft(edited);
			this.editedItem.set(null);
			return;
		}
		this.itemBusy.set(true);
		this.items.remove(this.data.month, row.id, edited.id).subscribe({
			next: () => this.refetchRow(row.id),
			error: (error: unknown) => this.failItem(error)
		});
	}

	protected dismiss() {
		if (this.isSaving()) {
			return;
		}
		this.close();
	}

	private isDraft(item: TransactionItem): boolean {
		return this.drafts().includes(item);
	}

	private sectionOptions(type: SectionType): readonly UiChipOption[] {
		return this.data.sections
			.filter(section => section.type === type)
			.map(section => ({ value: section.id, label: section.name }));
	}

	private create() {
		this.save(
			this.transactions.create(
				this.data.month,
				createBody(this.submittedModel())
			)
		);
	}

	private update(row: Transaction) {
		const body = updateBody(this.submittedModel(), row);
		if (Object.keys(body).length === 0) {
			this.close();
			return;
		}
		this.save(
			this.transactions.update(
				this.data.month,
				row.id,
				body,
				this.scope()
			)
		);
	}

	private save(request: Observable<PropagatedTransaction>) {
		this.isSaving.set(true);
		request.subscribe({
			next: saved => {
				this.warnUnchangedMonths(saved.propagation);
				this.changed = true;
				if (!this.data.row) {
					this.addedToSectionId = saved.sectionId;
				}
				if (!this.isEditing() && this.pendingItems().length > 0) {
					this.row.set(saved);
					this.model.set(
						initialRowModel({ ...this.data, row: saved })
					);
					this.savePendingItems(saved);
					return;
				}
				this.close();
			},
			error: (error: unknown) => this.failSaving(error)
		});
	}

	private warnUnchangedMonths(propagation: Propagation | null) {
		const notice = propagationNotice(propagation);
		if (notice) {
			this.toast.warning(notice);
		}
	}

	private savePendingItems(row: Transaction) {
		this.isSaving.set(true);
		this.itemBusy.set(true);
		from(this.pendingItems())
			.pipe(
				concatMap(item =>
					this.items
						.create(this.data.month, row.id, itemBody(item))
						.pipe(
							tap(updated => {
								this.row.set(updated);
								this.dropDraft(item);
							})
						)
				)
			)
			.subscribe({
				complete: () => {
					this.isSaving.set(false);
					this.itemBusy.set(false);
					this.update(this.row() ?? row);
				},
				error: (error: unknown) => {
					this.itemBusy.set(false);
					this.failSaving(error, ITEMS_FAILED_MESSAGE);
				}
			});
	}

	private keepDraft(
		edited: TransactionItem | "new",
		body: CreateTransactionItemBody
	) {
		const draft = draftItem(
			edited === "new" ? `draft-${this.nextDraftId++}` : edited.id,
			body
		);
		this.drafts.update(drafts =>
			edited === "new"
				? [...drafts, draft]
				: drafts.map(item => (item === edited ? draft : item))
		);
		this.editedItem.set(null);
	}

	private dropDraft(dropped: TransactionItem) {
		this.drafts.update(drafts => drafts.filter(item => item !== dropped));
	}

	private keepOpenItem(): boolean {
		const itemForm = this.itemForm();
		if (this.editedItem() === "new" && itemForm?.isBlank()) {
			this.editedItem.set(null);
		} else {
			itemForm?.save();
		}
		return this.editedItem() === null;
	}

	private failSaving(error: unknown, message = SAVE_FAILED_MESSAGE) {
		this.isSaving.set(false);
		reportHttpFailure(this.toast, error, message);
		if (apiErrorCode(error) === CONTACT_NOT_FOUND_CODE) {
			this.contacts.reload();
			return;
		}
		if (isNotFound(error)) {
			this.changed = true;
			this.close();
		}
	}

	private applyItemChange(updated: Transaction) {
		this.itemBusy.set(false);
		this.changed = true;
		this.row.set(updated);
		this.rowForm.amount().value.set(formatAmountText(updated.amount));
		this.editedItem.set(null);
	}

	private refetchRow(id: string) {
		this.transactions.list(this.data.month).subscribe({
			next: rows => {
				const updated = rows.find(row => row.id === id);
				if (updated) {
					this.applyItemChange(updated);
					return;
				}
				this.changed = true;
				this.close();
			},
			error: (error: unknown) => this.failItem(error)
		});
	}

	private failItem(error: unknown) {
		this.itemBusy.set(false);
		reportHttpFailure(this.toast, error, ITEM_FAILED_MESSAGE);
		if (isNotFound(error)) {
			const row = this.row();
			this.changed = true;
			if (row) {
				this.refetchRow(row.id);
			}
		}
	}

	private focusAfterRender(
		target: () => ElementRef<HTMLButtonElement> | undefined
	) {
		afterNextRender(
			{ write: () => target()?.nativeElement.focus() },
			{ injector: this.injector }
		);
	}

	private close() {
		this.dialogRef.close({
			changed: this.changed,
			addedToSectionId: this.addedToSectionId
		});
	}

	private focusFirstInvalid() {
		const field = this.rowForm;
		if (field.amount().invalid()) {
			this.amountInput()?.nativeElement.focus();
		} else if (field.description().invalid()) {
			this.descriptionInput().nativeElement.focus();
		} else if (field.shareValue().invalid()) {
			this.shareValueInput()?.nativeElement.focus();
			this.incomeShareValue()?.focus();
		} else if (
			field.installmentNumber().invalid() ||
			field.installmentTotal().invalid()
		) {
			this.installmentNumberInput()?.nativeElement.focus();
		} else if (
			field.debtorContactId().invalid() ||
			field.debtorSectionId().invalid()
		) {
			this.debtorFields()?.nativeElement.focus();
		} else if (field.debtorAmount().invalid()) {
			this.debtorAmountInput()?.nativeElement.focus();
		}
	}
}

function isNotFound(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse && error.status === NOT_FOUND_STATUS
	);
}
