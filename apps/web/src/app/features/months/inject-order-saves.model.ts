import { type Signal } from "@angular/core";
import { type Observable } from "rxjs";

import { type MonthRef } from "../../core/models";

export interface OrderTarget {
	month: MonthRef;
	key: string;
}

export interface OrderSave extends OrderTarget {
	latest: readonly string[];
	confirmed: readonly string[] | null;
}

export interface OrderSavesOptions {
	month: Signal<MonthRef>;
	loaded: Signal<unknown>;
	failedMessage: string;
	send: (target: OrderTarget, ids: readonly string[]) => Observable<unknown>;
	saved: () => void;
}
