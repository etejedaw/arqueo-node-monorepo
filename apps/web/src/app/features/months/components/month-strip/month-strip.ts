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
	monthLabel,
	monthPath,
	nextMonth,
	shortMonthLabel
} from "../../../../shared/utils/month-calendar";
import { type StepMonth, type StripMonth } from "./month-strip.model";

const ARROW_CLASS =
	"grid size-[40px] flex-none place-items-center rounded-full border border-line-hover bg-surface text-fg no-underline transition tap:size-[44px]";
const ACTIVE_ARROW_CLASS = `${ARROW_CLASS} hover:bg-surface-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`;
const INACTIVE_ARROW_CLASS = `${ARROW_CLASS} opacity-40`;

function stepOf(period: Period | undefined, prefix: string): StepMonth | null {
	return period
		? {
				path: monthPath(period),
				accessibleName: `${prefix}: ${monthLabel(period)}`
			}
		: null;
}

@Component({
	selector: "app-month-strip",
	imports: [RouterLink],
	template: `
		<nav aria-label="Meses" class="flex min-w-0 items-center gap-1.5">
			@if (previous(); as step) {
				<a
					[class]="activeArrowClass"
					[routerLink]="step.path"
					[attr.aria-label]="step.accessibleName"
				>
					<span aria-hidden="true" class="material-icons !text-lg"
						>arrow_back</span
					>
				</a>
			} @else {
				<span aria-hidden="true" [class]="inactiveArrowClass">
					<span class="material-icons !text-lg">arrow_back</span>
				</span>
			}
			@if (following(); as step) {
				<a
					[class]="activeArrowClass"
					[routerLink]="step.path"
					[attr.aria-label]="step.accessibleName"
				>
					<span aria-hidden="true" class="material-icons !text-lg"
						>arrow_forward</span
					>
				</a>
			} @else {
				<span aria-hidden="true" [class]="inactiveArrowClass">
					<span class="material-icons !text-lg">arrow_forward</span>
				</span>
			}
			<ul
				class="m-0 flex min-w-0 flex-1 list-none items-center gap-1 overflow-x-auto py-1 pr-6 pl-1 [scrollbar-width:none] [mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)]"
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
						</a>
					</li>
				}
				<li class="flex-none">
					<button
						type="button"
						class="flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-line-hover px-3 text-compact whitespace-nowrap text-fg-secondary transition tap:min-h-[44px] hover:border-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand aria-busy:cursor-progress"
						[attr.aria-label]="'Crear ' + nextLabel()"
						[attr.aria-busy]="creating() || null"
						(click)="onCreate()"
					>
						<span
							aria-hidden="true"
							class="material-icons !text-base"
							>add</span
						>
						{{ nextShort() }}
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

	private readonly links =
		viewChildren<ElementRef<HTMLAnchorElement>>("monthLink");

	protected readonly activeArrowClass = ACTIVE_ARROW_CLASS;
	protected readonly inactiveArrowClass = INACTIVE_ARROW_CLASS;

	private readonly sorted = computed(() =>
		[...this.periods()].sort(compareMonths)
	);

	protected readonly months = computed(() =>
		this.sorted().map((period): StripMonth => {
			const isProjection = compareMonths(period, this.today()) > 0;
			const name = monthLabel(period);
			return {
				path: monthPath(period),
				short: shortMonthLabel(period),
				year: period.year,
				isCurrent: isSameMonth(period, this.current()),
				isProjection,
				accessibleName: isProjection ? `${name}, proyección` : name
			};
		})
	);

	protected readonly previous = computed(() =>
		stepOf(
			this.sorted()
				.filter(period => compareMonths(period, this.current()) < 0)
				.at(-1),
			"Mes anterior"
		)
	);

	protected readonly following = computed(() =>
		stepOf(
			this.sorted().find(
				period => compareMonths(period, this.current()) > 0
			),
			"Mes siguiente"
		)
	);

	private readonly next = computed(() => {
		const last = this.sorted().at(-1);
		return last ? nextMonth(last) : this.today();
	});

	protected readonly nextLabel = computed(() =>
		monthLabel(this.next()).toLowerCase()
	);
	protected readonly nextShort = computed(() => shortMonthLabel(this.next()));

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

	protected onCreate() {
		if (this.creating()) {
			return;
		}
		this.create.emit(this.next());
	}
}
