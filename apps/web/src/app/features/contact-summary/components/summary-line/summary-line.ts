import { ChangeDetectionStrategy, Component, input } from "@angular/core";

import { type ContactSummaryLine } from "../../../../core/models";
import { ItemDatePipe } from "../../../../shared/utils/item-date-pipe";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";

@Component({
	selector: "app-summary-line",
	imports: [ItemDatePipe, MoneyPipe],
	template: `
		<div
			class="grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 py-2"
		>
			<div class="min-w-0">
				<p class="m-0 text-row break-words text-fg">
					{{ line().description }}
				</p>
				<p class="m-0 mt-0.5 text-[13px] break-words text-fg-muted">
					@if (line().date; as date) {
						<time class="tabular-nums" [attr.datetime]="date">{{
							date | itemDate
						}}</time>
						<span aria-hidden="true">{{ " · " }}</span>
					}
					<span>{{ line().sectionName }}</span>
					@if (line().installment; as installment) {
						<span aria-hidden="true">{{ " · " }}</span>
						<span class="tabular-nums"
							>cuota {{ installment.number }} de
							{{ installment.total }}</span
						>
					}
					@if (note()) {
						<span aria-hidden="true">{{ " · " }}</span>
						<span>{{ note() }}</span>
					}
				</p>
			</div>
			<span
				class="text-row font-medium text-fg tabular-nums whitespace-nowrap"
				>{{ line().amount | money }}</span
			>
		</div>
		@if (line().items.length > 0) {
			<ul
				class="m-0 mb-3 grid list-none gap-1.5 rounded-card bg-tint px-4 py-3 text-[13px] text-fg-secondary"
				[attr.aria-label]="'Detalle de ' + line().description"
			>
				@for (item of line().items; track item.id) {
					<li
						class="grid grid-cols-[52px_minmax(0,1fr)_auto] items-baseline gap-2"
					>
						<time
							class="text-xs text-fg-muted tabular-nums"
							[attr.datetime]="item.date"
							>{{ item.date | itemDate }}</time
						>
						<span class="break-words">{{ item.description }}</span>
						<span class="tabular-nums whitespace-nowrap">{{
							item.amount | money
						}}</span>
					</li>
				}
			</ul>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SummaryLine {
	readonly line = input.required<ContactSummaryLine>();
	readonly note = input("");
}
