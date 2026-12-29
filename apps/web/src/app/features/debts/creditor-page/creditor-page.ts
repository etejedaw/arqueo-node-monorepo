import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject
} from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { type MonthRef } from "../../../core/models";
import { AmountsService } from "../../../core/services/amounts";
import { DebtsService } from "../../../core/services/debts";
import {
	UiButton,
	UiEmptyState,
	UiEyebrow,
	UiSkeleton
} from "../../../shared/ui";
import { MoneyPipe } from "../../../shared/utils/money-pipe";
import {
	isSameMonth,
	monthLabel,
	parseMonth
} from "../../../shared/utils/month-calendar";
import { DebtGroup } from "../components/debt-group/debt-group";
import { MonthLinks } from "../components/month-links/month-links";
import { debtTotal, debtView } from "../debt-view";

const NOT_FOUND_STATUS = 404;

function isNotFound(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse && error.status === NOT_FOUND_STATUS
	);
}

function areSameMonth(a: MonthRef | null, b: MonthRef | null): boolean {
	return a === b || (a !== null && b !== null && isSameMonth(a, b));
}

@Component({
	selector: "app-creditor-page",
	imports: [
		DebtGroup,
		MoneyPipe,
		MonthLinks,
		RouterLink,
		UiButton,
		UiEmptyState,
		UiEyebrow,
		UiSkeleton
	],
	templateUrl: "./creditor-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class CreditorPage {
	private readonly debts = inject(DebtsService);
	private readonly amountsHidden = inject(AmountsService).hidden;
	private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
		requireSync: true
	});

	protected readonly skeletonPages = [0, 1];
	protected readonly skeletonRows = [0, 1, 2];
	protected readonly hasManyCreditors = this.debts.hasManyCreditors;
	protected readonly creditorId = computed(
		() => this.params().get("creditorId") ?? ""
	);
	protected readonly months = rxResource({
		params: () => this.creditorId(),
		stream: ({ params }) => this.debts.getMonths(params)
	});
	protected readonly availableMonths = computed(() =>
		this.months.hasValue() ? this.months.value().months : []
	);
	protected readonly month = computed(
		(): MonthRef | null =>
			parseMonth(this.params().get("year"), this.params().get("month")) ??
			this.availableMonths().at(-1) ??
			null,
		{ equal: areSameMonth }
	);
	protected readonly debt = rxResource({
		params: () => {
			const month = this.month();
			return month ? { creditorId: this.creditorId(), month } : undefined;
		},
		stream: ({ params }) => this.debts.get(params.creditorId, params.month)
	});

	protected readonly monthName = computed(() => {
		const month = this.month();
		return month ? monthLabel(month) : "";
	});
	protected readonly creditorName = computed(() => {
		if (this.months.hasValue()) {
			return this.months.value().name;
		}
		return this.debt.hasValue() ? this.debt.value().creditor.name : "";
	});
	protected readonly columns = computed(() =>
		this.debt.hasValue()
			? debtView(this.debt.value(), {
					amountsHidden: this.amountsHidden()
				})
			: null
	);
	protected readonly total = computed(() => {
		if (!this.debt.hasValue()) {
			return null;
		}
		const { total, creditor } = this.debt.value();
		return debtTotal(total, creditor.name, {
			amountsHidden: this.amountsHidden()
		});
	});

	protected readonly isMissing = computed(() =>
		isNotFound(this.months.error())
	);
	protected readonly isMissingMonth = computed(
		() => this.months.hasValue() && isNotFound(this.debt.error())
	);
	protected readonly hasFailed = computed(() =>
		[this.months.error(), this.debt.error()].some(
			error => error && !isNotFound(error)
		)
	);
	protected readonly isEmpty = computed(
		() => this.months.hasValue() && this.month() === null
	);
	protected readonly isLoading = computed(
		() => this.months.isLoading() || this.debt.isLoading()
	);

	protected retry() {
		if (this.months.error()) {
			this.months.reload();
		}
		if (this.debt.error()) {
			this.debt.reload();
		}
	}
}
