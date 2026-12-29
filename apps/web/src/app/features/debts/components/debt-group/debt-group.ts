import { ChangeDetectionStrategy, Component, input } from "@angular/core";

import { ItemDatePipe } from "../../../../shared/utils/item-date-pipe";
import {
	MoneyPipe,
	SignedMoneyPipe
} from "../../../../shared/utils/money-pipe";
import { type DebtViewGroup } from "../../debt-view.model";

let nextGroupId = 0;

@Component({
	selector: "app-debt-group",
	imports: [ItemDatePipe, MoneyPipe, SignedMoneyPipe],
	template: `
		<section class="flex flex-col gap-3" [attr.aria-labelledby]="headingId">
			<header class="pb-1">
				<h2
					class="m-0 font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] break-words text-fg"
					[id]="headingId"
				>
					{{ group().heading }}
				</h2>
				<p class="m-0 mt-1 text-xs text-fg-muted">{{ group().hint }}</p>
			</header>
			<ul class="m-0 list-none border-b border-line p-0">
				@for (line of group().lines; track $index) {
					<li class="border-t border-line">
						<div
							class="grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 py-2"
						>
							<div class="min-w-0">
								<p class="m-0 text-row break-words text-fg">
									{{ line.description }}
								</p>
								@if (line.date || line.details.length > 0) {
									<p
										class="m-0 mt-0.5 text-[13px] break-words text-fg-muted"
									>
										@if (line.date; as date) {
											<time
												class="tabular-nums"
												[attr.datetime]="date"
												>{{ date | itemDate }}</time
											>
										}
										@for (
											detail of line.details;
											track detail;
											let isFirst = $first
										) {
											@if (line.date || !isFirst) {
												<span aria-hidden="true">{{
													" · "
												}}</span>
											}
											<span class="tabular-nums">{{
												detail
											}}</span>
										}
									</p>
								}
							</div>
							<span
								class="text-row font-medium text-fg tabular-nums whitespace-nowrap"
								>{{
									group().isSigned
										? (line.amount | signedMoney: "income")
										: (line.amount | money)
								}}</span
							>
						</div>
						@if (line.items.length > 0) {
							<ul
								class="m-0 mb-3 grid list-none gap-1.5 rounded-card bg-tint px-4 py-3 text-[13px] text-fg-secondary"
								[attr.aria-label]="
									'Detalle de ' + line.description
								"
							>
								@for (item of line.items; track $index) {
									<li
										class="grid grid-cols-[52px_minmax(0,1fr)_auto] items-baseline gap-2"
									>
										<time
											class="text-xs text-fg-muted tabular-nums"
											[attr.datetime]="item.date"
											>{{ item.date | itemDate }}</time
										>
										<span class="break-words">{{
											item.description
										}}</span>
										<span
											class="tabular-nums whitespace-nowrap"
											>{{ item.amount | money }}</span
										>
									</li>
								}
							</ul>
						}
					</li>
				}
			</ul>
			<p
				class="m-0 flex items-center justify-between gap-3 rounded-card bg-tint px-5 py-4"
			>
				<span class="text-row font-semibold text-fg">Subtotal</span
				>{{ " "
				}}<span
					class="font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-fg tabular-nums whitespace-nowrap"
					>{{
						group().isSigned
							? (group().subtotal | signedMoney: "income")
							: (group().subtotal | money)
					}}</span
				>
			</p>
		</section>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DebtGroup {
	readonly group = input.required<DebtViewGroup>();

	protected readonly headingId = `debt-group-${nextGroupId++}`;
}
