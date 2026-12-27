import {
	booleanAttribute,
	ChangeDetectionStrategy,
	Component,
	input,
	model
} from "@angular/core";

import {
	type UiSegmentedControlSemantics,
	type UiSegmentedOption
} from "./ui-segmented-control.model";

@Component({
	selector: "ui-segmented-control",
	template: `
		<div
			[attr.role]="semantics() === 'radio' ? 'radiogroup' : 'group'"
			class="gap-[4px] p-[4px] bg-tint rounded-full"
			[class.inline-flex]="!block()"
			[class.grid]="block()"
			[class.grid-flow-col]="block()"
			[class.auto-cols-fr]="block()"
			[attr.aria-label]="label()"
		>
			@for (option of options(); track option.value) {
				<button
					type="button"
					[attr.role]="semantics() === 'radio' ? 'radio' : null"
					class="inline-flex items-center justify-center gap-1.5 min-h-[36px] tap:min-h-[44px] tap:min-w-[44px] rounded-full border-0 text-base font-medium cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
					[class]="
						(iconOnly()
							? 'min-w-[36px] px-2.5 '
							: block()
								? 'px-3 py-1 text-center leading-tight '
								: 'px-4 ') +
						(value() === option.value
							? 'bg-surface text-fg shadow-raised'
							: 'bg-transparent text-fg-secondary hover:text-fg')
					"
					[attr.aria-checked]="
						semantics() === 'radio'
							? value() === option.value
							: null
					"
					[attr.aria-pressed]="
						semantics() === 'toggle'
							? value() === option.value
							: null
					"
					[attr.title]="
						option.hint ?? (iconOnly() ? option.label : null)
					"
					(click)="value.set(option.value)"
				>
					@if (option.icon) {
						<span
							aria-hidden="true"
							class="material-icons"
							[class.text-base]="!iconOnly()"
							[class.text-lg]="iconOnly()"
							>{{ option.icon }}</span
						>
					}
					@if (iconOnly()) {
						<span class="sr-only">{{ option.label }}</span>
					} @else {
						{{ option.label }}
					}
					@if (option.count !== undefined) {
						<span class="tabular-nums text-sm text-fg-muted">{{
							option.count
						}}</span>
					}
				</button>
			}
		</div>
	`,
	host: {
		"[class.inline-block]": "!block()",
		"[class.block]": "block()"
	},
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiSegmentedControl<T extends string = string> {
	readonly options = input.required<readonly UiSegmentedOption<T>[]>();
	readonly label = input.required<string>();
	readonly iconOnly = input(false, { transform: booleanAttribute });
	readonly block = input(false, { transform: booleanAttribute });
	readonly semantics = input<UiSegmentedControlSemantics>("radio");
	readonly value = model.required<T>();
}
