import {
	type MonthRef,
	type Section,
	type SectionType
} from "../../../../core/models";

export interface SectionEditorData {
	month: MonthRef;
	section: Section | null;
	type: SectionType;
	sections: Section[];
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
	recurringByDefault: boolean;
	description: string;
	defaultContactId: string;
}
