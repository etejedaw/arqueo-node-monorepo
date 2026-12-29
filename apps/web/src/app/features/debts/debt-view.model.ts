import { type DebtItem } from "../../core/models";

export interface DebtViewLine {
	description: string;
	date: string | null;
	details: string[];
	amount: number;
	items: DebtItem[];
}

export interface DebtViewGroup {
	heading: string;
	hint: string;
	lines: DebtViewLine[];
	subtotal: number;
	isSigned: boolean;
}

export interface DebtViewOptions {
	amountsHidden: boolean;
}

export interface DebtViewTotal {
	label: string;
	amount: number;
	explanation: string;
}
