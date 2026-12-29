import { computed, inject, type Signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { forkJoin, startWith, Subject, switchMap, take } from "rxjs";

import { type MonthRef } from "../../core/models";
import { injectContactNames } from "./inject-contact-names";
import { injectRowOrder } from "./inject-row-order";
import { injectSectionOrder } from "./inject-section-order";
import { isMissingMonth } from "./missing-month-error";
import { MonthSummaryService } from "./month-summary";
import { buildMonthView } from "./month-view";
import { inRowOrder, inSectionOrder } from "./section-order";
import { SectionsService } from "./sections";
import { TransactionsService } from "./transactions";

export function injectMonthData(month: Signal<MonthRef>) {
	const summaries = inject(MonthSummaryService);
	const sections = inject(SectionsService);
	const transactions = inject(TransactionsService);

	const restarted = new Subject<void>();

	const resource = rxResource({
		params: () => month(),
		stream: ({ params }) =>
			restarted.pipe(
				startWith(undefined),
				switchMap(() =>
					forkJoin({
						summary: summaries.get(params),
						sections: sections.list(params),
						rows: transactions.list(params)
					})
				),
				take(1)
			)
	});

	function reload() {
		if (!resource.reload()) {
			restarted.next();
		}
	}

	function clear() {
		resource.set(undefined);
	}

	const loaded = computed(() =>
		resource.hasValue() ? resource.value() : undefined
	);
	const contactNames = injectContactNames(loaded);
	const sectionOrder = injectSectionOrder({
		month,
		sections: computed(() => loaded()?.sections),
		saved: reload
	});
	const rowOrder = injectRowOrder({
		month,
		rows: computed(() => loaded()?.rows),
		saved: reload
	});
	const view = computed(() => {
		const data = loaded();
		return data
			? buildMonthView(
					inRowOrder(
						inSectionOrder(data, sectionOrder.order()),
						rowOrder.orders()
					),
					contactNames()
				)
			: null;
	});
	const isMissing = computed(() => isMissingMonth(resource.error()));
	const hasFailed = computed(
		() => resource.status() === "error" && !isMissing()
	);
	const isLoading = computed(() => !loaded() && !isMissing() && !hasFailed());

	return {
		view,
		isMissing,
		hasFailed,
		isLoading,
		moveSection: sectionOrder.move,
		moveRow: rowOrder.move,
		reload,
		clear
	};
}
