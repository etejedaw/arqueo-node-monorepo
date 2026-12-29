import { type Signal } from "@angular/core";

import { type MonthRef, type Transaction } from "../../core/models";

export interface RowOrderOptions {
	month: Signal<MonthRef>;
	rows: Signal<readonly Transaction[] | undefined>;
	saved: () => void;
}
