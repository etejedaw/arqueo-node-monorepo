import { ChangeDetectionStrategy, Component, input } from "@angular/core";

@Component({
	selector: "ui-empty-state",
	template: `
		<section
			class="flex flex-col items-center px-4 py-14 text-center"
			[attr.aria-label]="heading()"
		>
			<div
				aria-hidden="true"
				class="mb-5 flex size-[72px] items-center justify-center rounded-full bg-tint text-fg-secondary"
			>
				<span class="material-icons text-[32px]">{{ icon() }}</span>
			</div>
			<h2
				class="m-0 mb-2 font-display text-2xl font-semibold tracking-tight text-fg text-balance"
			>
				{{ heading() }}
			</h2>
			@if (hint()) {
				<p
					class="m-0 mb-6 max-w-md text-base leading-relaxed text-fg-secondary text-pretty"
				>
					{{ hint() }}
				</p>
			}
			<ng-content />
		</section>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiEmptyState {
	readonly icon = input.required<string>();
	readonly heading = input.required<string>();
	readonly hint = input("");
}
