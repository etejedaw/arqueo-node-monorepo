import { type Observable } from "rxjs";

export interface RowChange {
	request: Observable<void>;
	done: string;
	failed: string;
}
