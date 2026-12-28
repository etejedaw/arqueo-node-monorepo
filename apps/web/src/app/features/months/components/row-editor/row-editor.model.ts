import {
	type MonthRef,
	type Section,
	type Transaction,
	type TransactionItem
} from "../../../../core/models";

export interface RowEditorData {
	month: MonthRef;
	sections: Section[];
	row: Transaction | null;
	sectionId: string | null;
}

export interface RowEditorResult {
	changed: boolean;
	addedToSectionId?: string;
}

export type RowShareMode = "section" | "percent" | "fixed";

export type RowOwnership = "whole" | "shared";

export type RowAmountSource = "single" | "items";

export type RowRepeat = "once" | "monthly" | "installments";

export type EditedItem = TransactionItem | "new" | null;

export interface RowShare {
	shareMode: RowShareMode;
	shareValue: string;
}

export interface RowFormModel extends RowShare {
	amount: string;
	description: string;
	sectionId: string;
	repeat: RowRepeat;
	installmentNumber: string;
	installmentTotal: string;
	stopRepeating: boolean;
	date: string;
	notes: string;
	contactId: string;
	splitContactId: string;
	hasDebtor: boolean;
	debtorContactId: string;
	debtorAmount: string;
	debtorSectionId: string;
}

export interface ExpenseParts {
	amount: number;
	myShare: number;
	ownerId: string;
	ownerName: string | null;
	restContactId: string;
	restContactName: string | null;
}
