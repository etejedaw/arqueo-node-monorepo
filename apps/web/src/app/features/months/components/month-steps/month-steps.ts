import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input
} from "@angular/core";
import { RouterLink } from "@angular/router";

import { type MonthRef, type Period } from "../../../../core/models";
import {
	compareMonths,
	monthLabel,
	monthPath
} from "../../../../shared/utils/month-calendar";
import { type StepMonth } from "./month-steps.model";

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
	selector: "app-month-steps",
	imports: [RouterLink],
	template: `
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
		<ng-content />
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
	`,
	host: { class: "flex items-center justify-between gap-3.5" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthSteps {
	readonly periods = input.required<readonly Period[]>();
	readonly current = input.required<MonthRef>();

	protected readonly activeArrowClass = ACTIVE_ARROW_CLASS;
	protected readonly inactiveArrowClass = INACTIVE_ARROW_CLASS;

	private readonly sorted = computed(() =>
		[...this.periods()].sort(compareMonths)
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
}
