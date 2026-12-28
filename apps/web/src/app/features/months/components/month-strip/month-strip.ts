import {
	afterRenderEffect,
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	output,
	viewChildren
} from "@angular/core";
import { RouterLink } from "@angular/router";

import { type MonthRef, type Period } from "../../../../core/models";
import {
	compareMonths,
	isSameMonth,
	LAST_YEAR,
	monthLabel,
	monthPath,
	nextMonth,
	shortMonthLabel
} from "../../../../shared/utils/month-calendar";
import { type NextMonth, type StripMonth } from "./month-strip.model";

@Component({
	selector: "app-month-strip",
	imports: [RouterLink],
	template: `
		<nav aria-label="Meses">
			<ul
				class="m-0 flex list-none items-center gap-1 overflow-x-auto py-1 pr-6 pl-1 [scrollbar-width:none] [mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)]"
			>
				@for (month of months(); track month.path) {
					<li class="flex-none">
						<a
							#monthLink
							class="flex min-h-[36px] items-center gap-1 rounded-full border border-transparent px-3 text-compact whitespace-nowrap text-fg-secondary no-underline transition tap:min-h-[44px] hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-[current=page]:border-line-hover aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-fg"
							[class.italic]="month.isProjection"
							[routerLink]="month.path"
							[attr.aria-current]="
								month.isCurrent ? 'page' : null
							"
							[attr.aria-label]="month.accessibleName"
						>
							{{ month.short }}
							<span class="text-fg-muted tabular-nums">{{
								month.year
							}}</span>
							@if (month.isClosed) {
								<span
									aria-hidden="true"
									class="material-icons !text-sm text-fg-muted"
									title="Mes cerrado"
									>lock</span
								>
							}
						</a>
					</li>
				}
				@if (next(); as next) {
					<li class="flex-none">
						<button
							type="button"
							class="flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-line-hover px-3 text-compact whitespace-nowrap text-fg-secondary transition tap:min-h-[44px] hover:border-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-busy:cursor-progress"
							[attr.aria-label]="'Crear ' + next.label"
							[attr.aria-busy]="creating() || null"
							(click)="onCreate(next.month)"
						>
							<span
								aria-hidden="true"
								class="material-icons !text-base"
								>add</span
							>
							{{ next.short }}
						</button>
					</li>
				}
				<li class="flex-none">
					<button
						type="button"
						class="flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-line-hover px-3 text-compact whitespace-nowrap text-fg-secondary transition tap:min-h-[44px] hover:border-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-busy:cursor-progress"
						aria-haspopup="dialog"
						(click)="onOther()"
					>
						<span
							aria-hidden="true"
							class="material-icons !text-base"
							>calendar_month</span
						>
						Otro mes
					</button>
				</li>
			</ul>
		</nav>
	`,
	host: { class: "block min-w-0" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthStrip {
	readonly periods = input.required<readonly Period[]>();
	readonly current = input.required<MonthRef>();
	readonly today = input.required<MonthRef>();
	readonly creating = input(false);
	readonly create = output<MonthRef>();
	readonly otherRequested = output<void>();

	private readonly links =
		viewChildren<ElementRef<HTMLAnchorElement>>("monthLink");

	private readonly sorted = computed(() =>
		[...this.periods()].sort(compareMonths)
	);

	protected readonly months = computed(() =>
		this.sorted().map((period): StripMonth => {
			const isProjection = compareMonths(period, this.today()) > 0;
			const isClosed = period.closedAt !== null;
			return {
				path: monthPath(period),
				short: shortMonthLabel(period),
				year: period.year,
				isCurrent: isSameMonth(period, this.current()),
				isProjection,
				isClosed,
				accessibleName: [
					monthLabel(period),
					...(isProjection ? ["proyección"] : []),
					...(isClosed ? ["cerrado"] : [])
				].join(", ")
			};
		})
	);

	protected readonly next = computed<NextMonth | null>(() => {
		const last = this.sorted().at(-1);
		const month = last ? nextMonth(last) : this.today();
		return month.year > LAST_YEAR
			? null
			: {
					month,
					label: monthLabel(month).toLowerCase(),
					short: shortMonthLabel(month)
				};
	});

	constructor() {
		afterRenderEffect({
			read: () => {
				const index = this.months().findIndex(month => month.isCurrent);
				this.links()[index]?.nativeElement.scrollIntoView({
					block: "nearest",
					inline: "center"
				});
			}
		});
	}

	protected onCreate(month: MonthRef) {
		if (this.creating()) {
			return;
		}
		this.create.emit(month);
	}

	protected onOther() {
		if (this.creating()) {
			return;
		}
		this.otherRequested.emit();
	}
}
