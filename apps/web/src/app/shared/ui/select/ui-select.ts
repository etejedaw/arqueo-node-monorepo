import {
	ChangeDetectionStrategy,
	Component,
	input,
	model
} from "@angular/core";

import { type UiSelectOption } from "./ui-select.model";

@Component({
	selector: "ui-select",
	template: `
		<select
			class="ui-input cursor-pointer appearance-none truncate !pr-10"
			[id]="selectId()"
			(change)="choose($event)"
		>
			@for (option of options(); track option.value) {
				<option
					[value]="option.value"
					[selected]="option.value === value()"
					[textContent]="option.label"
				></option>
			}
		</select>
		<span
			aria-hidden="true"
			class="material-icons pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-fg-muted"
			>expand_more</span
		>
	`,
	host: { class: "relative block min-w-0" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiSelect {
	readonly selectId = input.required<string>();
	readonly options = input.required<readonly UiSelectOption[]>();
	readonly value = model.required<string>();

	protected choose(event: Event) {
		this.value.set((event.target as HTMLSelectElement).value);
	}
}
