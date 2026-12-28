import {
	type CreateTransactionBody,
	type CreateTransactionItemBody,
	type Installment,
	type Section,
	type ShareType,
	type Transaction,
	type TransactionDebtorBody,
	type TransactionItem,
	type UpdateTransactionBody
} from "../../../../core/models";
import {
	formatAmountText,
	parseAmountText,
	parseCountText
} from "../../../../shared/utils/amount-text";
import { previewShare, shareBody } from "../../share-choice";
import {
	type RowEditorData,
	type RowFormModel,
	type RowShare,
	type RowShareMode
} from "./row-editor.model";

export function shareTypeOf(mode: RowShareMode): ShareType | null {
	return mode === "section" ? null : mode;
}

function storedShare(row: Transaction | null): RowShare {
	return {
		shareMode: row?.shareType ?? "section",
		shareValue: row?.shareValue?.toString() ?? ""
	};
}

export function incomeModel(
	model: RowFormModel,
	row: Transaction | null,
	wasIncome: boolean
): RowFormModel {
	if (row && row.items.length > 0) {
		return { ...model, ...storedShare(wasIncome ? row : null) };
	}
	return model.shareMode === "section"
		? { ...model, splitContactId: "" }
		: model;
}

function defaultSection(data: RowEditorData): Section | undefined {
	return (
		data.sections.find(section => section.id === data.sectionId) ??
		data.sections.find(section => section.type === "expense") ??
		data.sections[0]
	);
}

function onlyIncomeSectionId({ sections }: RowEditorData): string {
	const income = sections.filter(section => section.type === "income");
	return income.length === 1 ? income[0].id : "";
}

function debtorBody(model: RowFormModel): TransactionDebtorBody | null {
	if (!model.hasDebtor) {
		return null;
	}
	return {
		contactId: model.debtorContactId,
		amount: parseAmountText(model.debtorAmount) ?? 0,
		sectionId: model.debtorSectionId
	};
}

function installmentBody(model: RowFormModel): Installment {
	return {
		number: parseCountText(model.installmentNumber) ?? 1,
		total: parseCountText(model.installmentTotal) ?? 1
	};
}

export function changesDebtor(
	model: RowFormModel,
	row: Transaction | null
): boolean {
	const next = debtorBody(model);
	const current = row?.debtor ?? null;
	if (!next || !current) {
		return next !== current;
	}
	return (
		next.contactId !== current.contactId ||
		next.amount !== current.amount ||
		next.sectionId !== (current.sectionId ?? "")
	);
}

export function initialRowModel(data: RowEditorData): RowFormModel {
	const row = data.row;
	if (row) {
		return {
			amount: formatAmountText(row.amount),
			description: row.description,
			sectionId: row.sectionId,
			...storedShare(row),
			repeat: "once",
			installmentNumber: "1",
			installmentTotal: "",
			stopRepeating: false,
			date: row.date ?? "",
			notes: row.notes ?? "",
			contactId: row.contactId ?? "",
			splitContactId: row.splitContactId ?? "",
			hasDebtor: row.debtor !== null,
			debtorContactId: row.debtor?.contactId ?? "",
			debtorAmount: row.debtor ? formatAmountText(row.debtor.amount) : "",
			debtorSectionId: row.debtor
				? (row.debtor.sectionId ?? "")
				: onlyIncomeSectionId(data)
		};
	}
	const section = defaultSection(data);
	return {
		amount: "",
		description: "",
		sectionId: section?.id ?? "",
		shareMode: "section",
		shareValue: "",
		repeat: section?.recurringByDefault ? "monthly" : "once",
		installmentNumber: "1",
		installmentTotal: "",
		stopRepeating: false,
		date: "",
		notes: "",
		contactId: "",
		splitContactId: "",
		hasDebtor: false,
		debtorContactId: "",
		debtorAmount: "",
		debtorSectionId: onlyIncomeSectionId(data)
	};
}

export function draftItem(
	id: string,
	{
		shareType = null,
		shareValue = null,
		...fields
	}: CreateTransactionItemBody
): TransactionItem {
	return {
		...fields,
		id,
		shareType,
		shareValue,
		myShare:
			previewShare(fields.amount, shareType, String(shareValue ?? "")) ??
			fields.amount
	};
}

export function itemBody({
	description,
	amount,
	date,
	shareType,
	shareValue
}: TransactionItem): CreateTransactionItemBody {
	return { description, amount, date, shareType, shareValue };
}

export function createBody(model: RowFormModel): CreateTransactionBody {
	const share = shareBody(shareTypeOf(model.shareMode), model.shareValue);
	const notes = model.notes.trim();
	const body: CreateTransactionBody = {
		sectionId: model.sectionId,
		description: model.description.trim(),
		amount: parseAmountText(model.amount) ?? 0
	};
	if (share.shareType !== null) {
		body.shareType = share.shareType;
		body.shareValue = share.shareValue;
	}
	if (model.date) {
		body.date = model.date;
	}
	if (notes) {
		body.notes = notes;
	}
	if (model.contactId) {
		body.contactId = model.contactId;
	}
	if (model.splitContactId) {
		body.splitContactId = model.splitContactId;
	}
	const debtor = debtorBody(model);
	if (debtor) {
		body.debtor = debtor;
	}
	if (model.repeat === "installments") {
		body.installment = installmentBody(model);
	} else {
		body.recurring = model.repeat === "monthly";
	}
	return body;
}

export function updateBody(
	model: RowFormModel,
	row: Transaction
): UpdateTransactionBody {
	const body: UpdateTransactionBody = {};
	const description = model.description.trim();
	if (description !== row.description) {
		body.description = description;
	}
	const amount = parseAmountText(model.amount);
	if (row.items.length === 0 && amount !== null && amount !== row.amount) {
		body.amount = amount;
	}
	if (model.sectionId !== row.sectionId) {
		body.sectionId = model.sectionId;
	}
	const share = shareBody(shareTypeOf(model.shareMode), model.shareValue);
	if (
		share.shareType !== row.shareType ||
		share.shareValue !== row.shareValue
	) {
		body.shareType = share.shareType;
		body.shareValue = share.shareValue;
	}
	const date = model.date || null;
	if (date !== row.date) {
		body.date = date;
	}
	const notes = model.notes.trim() || null;
	if (notes !== row.notes) {
		body.notes = notes;
	}
	const contactId = model.contactId || null;
	if (contactId !== row.contactId) {
		body.contactId = contactId;
	}
	const splitContactId = model.splitContactId || null;
	if (splitContactId !== row.splitContactId) {
		body.splitContactId = splitContactId;
	}
	if (changesDebtor(model, row)) {
		body.debtor = debtorBody(model);
	}
	if (model.stopRepeating) {
		body.recurring = false;
	} else if (model.repeat === "monthly") {
		body.recurring = true;
	} else if (model.repeat === "installments") {
		body.installment = installmentBody(model);
	}
	return body;
}
