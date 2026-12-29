import {
	afterRenderEffect,
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	viewChildren
} from "@angular/core";
import { RouterLink } from "@angular/router";

import { type MonthRef } from "../../../../core/models";
import {
	isSameMonth,
	monthLabel,
	shortMonthLabel
} from "../../../../shared/utils/month-calendar";
import { debtUrl } from "../../debts-route";

@Component({
	selector: "app-month-links",
	imports: [RouterLink],
	template: `
		<nav aria-label="Meses">
			<ul
				class="m-0 flex list-none items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none]"
			>
				@for (month of links(); track month.path) {
					<li class="flex-none">
						<a
							#monthLink
							class="flex min-h-[36px] items-center gap-1 rounded-full border border-transparent px-3 text-compact whitespace-nowrap text-fg-secondary no-underline transition tap:min-h-[44px] hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-[current=page]:border-line-hover aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-fg"
							[routerLink]="month.path"
							[attr.aria-current]="month.isShown ? 'page' : null"
							[attr.aria-label]="month.label"
						>
							{{ month.short }}
							<span class="text-fg-muted tabular-nums">{{
								month.year
							}}</span>
						</a>
					</li>
				}
			</ul>
		</nav>
	`,
	host: { class: "block min-w-0" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthLinks {
	readonly creditorId = input.required<string>();
	readonly months = input.required<readonly MonthRef[]>();
	readonly shown = input.required<MonthRef | null>();

	private readonly anchors =
		viewChildren<ElementRef<HTMLAnchorElement>>("monthLink");

	protected readonly links = computed(() => {
		const shown = this.shown();
		return this.months().map(month => ({
			path: debtUrl(this.creditorId(), month),
			label: monthLabel(month),
			short: shortMonthLabel(month),
			year: month.year,
			isShown: shown !== null && isSameMonth(month, shown)
		}));
	});

	constructor() {
		afterRenderEffect({
			read: () => {
				const index = this.links().findIndex(({ isShown }) => isShown);
				this.anchors()[index]?.nativeElement.scrollIntoView({
					block: "nearest",
					inline: "center"
				});
			}
		});
	}
}
