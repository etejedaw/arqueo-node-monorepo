import {
	type MonthRef,
	type Section,
	type Transaction
} from "../../../../core/models";
import { type ContactNames } from "../../month-view.model";

export interface RowDetailData {
	month: MonthRef;
	section: Section;
	row: Transaction;
	paid: boolean;
	contactNames: ContactNames;
	editable: boolean;
}

export interface RowDetailResult {
	edit: boolean;
}

export interface RowFact {
	label: string;
	value: string;
}
