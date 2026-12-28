export type SectionType = "income" | "expense";

export type ShareType = "percent" | "fixed";

export interface Section {
	id: string;
	code: string;
	name: string;
	description: string | null;
	type: SectionType;
	sortOrder: number;
	countsInTotal: boolean;
	recurringByDefault: boolean;
	autoPaid: boolean;
	shareValue: number;
	defaultContactId: string | null;
	notifyContact: boolean;
}

export interface SectionCode {
	code: string;
	name: string;
}

export interface CreateSectionBody {
	name: string;
	type: SectionType;
	description?: string;
	sortOrder?: number;
	countsInTotal?: boolean;
	recurringByDefault?: boolean;
	autoPaid?: boolean;
	shareValue?: number;
	defaultContactId?: string | null;
	notifyContact?: boolean;
	code?: string;
	connect?: boolean;
}

export interface DeleteSectionOptions {
	withTransactions?: boolean;
}

export type UpdateSectionBody = Partial<
	Pick<
		Section,
		| "name"
		| "sortOrder"
		| "countsInTotal"
		| "recurringByDefault"
		| "autoPaid"
		| "shareValue"
		| "defaultContactId"
		| "notifyContact"
	> & { description: string | null }
>;
