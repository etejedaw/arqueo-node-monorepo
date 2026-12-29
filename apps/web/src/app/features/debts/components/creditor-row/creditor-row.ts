import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { type Creditor } from "../../../../core/models";
import { AmountsService } from "../../../../core/services/amounts";
import { DebtsService } from "../../../../core/services/debts";
import { UiSkeleton } from "../../../../shared/ui";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { monthLabel } from "../../../../shared/utils/month-calendar";
import { debtTotal } from "../../debt-view";
import { creditorUrl } from "../../debts-route";

@Component({
	selector: "app-creditor-row",
	imports: [MoneyPipe, RouterLink, UiSkeleton],
	template: `
		<a
			class="grid min-h-[72px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 rounded-card px-2 py-3 text-fg no-underline transition hover:bg-surface-hover hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
			[routerLink]="url()"
		>
			<span
				aria-hidden="true"
				class="grid size-8 place-items-center rounded-full bg-brand-subtle text-xs font-semibold text-brand"
				>{{ creditor().name.charAt(0).toUpperCase() }}</span
			>
			<span
				class="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1"
			>
				<span class="min-w-0">
					<span class="block text-row font-medium break-words">{{
						creditor().name
					}}</span>
					@if (latest(); as latest) {
						<span class="block text-xs text-fg-muted">{{
							latest.month
						}}</span>
					} @else if (months.hasValue()) {
						<span class="block text-xs text-fg-muted"
							>Todavía no hay cuentas que mostrar</span
						>
					} @else if (months.error()) {
						<span class="block text-xs text-fg-muted"
							>No pudimos cargar el total</span
						>
					}
				</span>
				@if (latest(); as latest) {
					<span class="sm:text-right">
						<span class="block text-xs text-fg-secondary">{{
							latest.total.label
						}}</span>
						<span
							class="block font-display text-lg font-semibold tracking-[-0.02em] tabular-nums whitespace-nowrap"
							>{{ latest.total.amount | money }}</span
						>
					</span>
				} @else if (months.isLoading()) {
					<ui-skeleton
						aria-hidden="true"
						variant="text"
						class="w-24"
					/>
				}
			</span>
			<span
				aria-hidden="true"
				class="material-icons text-lg text-fg-muted"
				>chevron_right</span
			>
		</a>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class CreditorRow {
	private readonly debts = inject(DebtsService);
	private readonly amountsHidden = inject(AmountsService).hidden;

	readonly creditor = input.required<Creditor>();

	protected readonly url = computed(() => creditorUrl(this.creditor().id));
	protected readonly months = rxResource({
		params: () => this.creditor().id,
		stream: ({ params }) => this.debts.getMonths(params)
	});
	protected readonly latest = computed(() => {
		const last = this.months.hasValue()
			? this.months.value().months.at(-1)
			: undefined;
		return last
			? {
					month: monthLabel(last),
					total: debtTotal(last.total, this.creditor().name, {
						amountsHidden: this.amountsHidden()
					})
				}
			: null;
	});
}
