import { type Signal } from "@angular/core";

import { type MonthRef, type Section } from "../../core/models";

export interface SectionOrderOptions {
	month: Signal<MonthRef>;
	sections: Signal<readonly Section[] | undefined>;
	saved: () => void;
}

export interface SectionOrderSave {
	month: MonthRef;
	latest: readonly string[];
	confirmed: readonly string[] | null;
}
