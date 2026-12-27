import { ChangeDetectionStrategy, Component, input } from "@angular/core";

let nextGroupId = 0;

@Component({
	selector: "app-summary-group",
	template: `
		<section class="flex flex-col gap-3" [attr.aria-labelledby]="headingId">
			<header class="pb-1">
				<h2
					class="m-0 font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-fg"
					[id]="headingId"
				>
					{{ heading() }}
				</h2>
				<p class="m-0 mt-1 text-xs text-fg-muted">{{ hint() }}</p>
			</header>
			<div class="border-b border-line">
				<ng-content />
			</div>
			<p
				class="m-0 flex items-center justify-between gap-3 rounded-[14px] bg-tint px-5 py-4"
			>
				<span class="text-[15px] font-semibold text-fg">Subtotal</span
				>{{ " "
				}}<span
					class="font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-fg tabular-nums whitespace-nowrap"
					>{{ subtotal() }}</span
				>
			</p>
		</section>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SummaryGroup {
	readonly heading = input.required<string>();
	readonly hint = input.required<string>();
	readonly subtotal = input.required<string>();

	protected readonly headingId = `summary-group-${nextGroupId++}`;
}
