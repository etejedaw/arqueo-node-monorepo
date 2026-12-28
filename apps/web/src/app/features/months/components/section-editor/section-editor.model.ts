import {
	type MonthRef,
	type Section,
	type SectionType,
	type Transaction
} from "../../../../core/models";

export interface SectionEditorData {
	month: MonthRef;
	section: Section | null;
	type: SectionType;
	sections: Section[];
	rows: readonly Transaction[];
}

export interface SectionEditorResult {
	changed: boolean;
}

export type SectionLink = "connect" | "separate";

export interface SectionFormModel {
	name: string;
	type: SectionType;
	isShared: boolean;
	shareValue: string;
	alreadyCounted: boolean;
	autoPaid: boolean;
	recurringByDefault: boolean;
	repeatExisting: boolean;
	description: string;
	defaultContactId: string;
	notifyContact: boolean;
}
