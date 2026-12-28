import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type ContactSummaryAdjustment } from "../../../../core/models";
import { injectPrivateMoney } from "../../../../shared/utils/private-money";

@Component({
	selector: "app-adjustment-line",
	template: `
		@if (editable()) {
			<button
				type="button"
				class="-mx-2 grid min-h-[52px] w-[calc(100%+16px)] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3.5 rounded-[10px] px-2 py-2 text-left text-fg transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
				[attr.aria-label]="
					'Editar ajuste ' +
					adjustment().description +
					', ' +
					amount()
				"
				(click)="opened.emit()"
			>
				<span class="text-row break-words">{{
					adjustment().description
				}}</span>
				<span
					class="text-row font-medium tabular-nums whitespace-nowrap"
					>{{ amount() }}</span
				>
				<span
					aria-hidden="true"
					class="material-icons !text-base text-fg-muted"
					>edit</span
				>
			</button>
		} @else {
			<div
				class="flex min-h-[52px] items-center justify-between gap-3.5 py-2"
			>
				<span class="min-w-0 text-row break-words">{{
					adjustment().description
				}}</span>
				<span
					class="text-row font-medium tabular-nums whitespace-nowrap"
					>{{ amount() }}</span
				>
			</div>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdjustmentLine {
	private readonly money = injectPrivateMoney();

	readonly adjustment = input.required<ContactSummaryAdjustment>();
	readonly editable = input(true);
	readonly opened = output<void>();

	protected readonly amount = computed(() =>
		this.money.formatSigned(this.adjustment().amount, "income")
	);
}
