import { HttpErrorResponse } from "@angular/common/http";
import { computed, inject, type Signal } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { forkJoin, startWith, Subject, switchMap, take } from "rxjs";

import { type MonthRef } from "../../core/models";
import { apiErrorCode } from "../../core/utils/api-error";
import { injectContactNames } from "./inject-contact-names";
import { injectSectionOrder } from "./inject-section-order";
import { MonthSummaryService } from "./month-summary";
import { buildMonthView } from "./month-view";
import { inSectionOrder } from "./section-order";
import { SectionsService } from "./sections";
import { TransactionsService } from "./transactions";

const NOT_FOUND_STATUS = 404;

function isMissingMonth(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse &&
		error.status === NOT_FOUND_STATUS &&
		apiErrorCode(error) === "PERIOD_NOT_FOUND"
	);
}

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

	const loaded = computed(() =>
		resource.hasValue() ? resource.value() : undefined
	);
	const contactNames = injectContactNames(loaded);
	const sectionOrder = injectSectionOrder({
		month,
		sections: computed(() => loaded()?.sections),
		saved: reload
	});
	const view = computed(() => {
		const data = loaded();
		return data
			? buildMonthView(
					inSectionOrder(data, sectionOrder.order()),
					contactNames()
				)
			: null;
	});
	const isMissing = computed(() => isMissingMonth(resource.error()));
	const hasFailed = computed(
		() => resource.status() === "error" && !isMissing()
	);
	const isLoading = computed(() => resource.status() === "loading");

	return {
		view,
		isMissing,
		hasFailed,
		isLoading,
		moveSection: sectionOrder.move,
		reload
	};
}
