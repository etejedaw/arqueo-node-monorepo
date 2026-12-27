import {
	ChangeDetectionStrategy,
	Component,
	type ElementRef,
	input,
	model,
	viewChild
} from "@angular/core";
import { type FieldTree, FormField } from "@angular/forms/signals";

import { type ShareType } from "../../../../core/models";
import {
	UiFieldError,
	UiFieldLabel,
	UiInput,
	UiSegmentedControl,
	type UiSegmentedOption
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";

const UNIT_OPTIONS: readonly UiSegmentedOption<ShareType>[] = [
	{ value: "percent", label: "Porcentaje", icon: "percent" },
	{ value: "fixed", label: "Monto en pesos", icon: "attach_money" }
];

let nextIncomeShareValueId = 0;

@Component({
	selector: "app-income-share-value",
	imports: [
		FormField,
		UiFieldError,
		UiFieldLabel,
		UiInput,
		UiSegmentedControl
	],
	template: `
		<label uiFieldLabel [for]="id">{{ label() }}</label>
		<div class="flex items-center gap-2">
			<input
				#valueInput
				uiInput
				inputmode="numeric"
				autocomplete="off"
				class="min-w-0 flex-1 tabular-nums"
				[id]="id"
				[formField]="valueField()"
				[attr.aria-invalid]="shownError(valueField()()) ? true : null"
				[attr.aria-describedby]="
					shownError(valueField()()) ? id + '-error' : null
				"
			/>
			<ui-segmented-control
				class="flex-none"
				iconOnly
				label="Unidad de lo que es tuyo"
				[options]="unitOptions"
				[(value)]="unit"
			/>
		</div>
		@if (shownError(valueField()()); as message) {
			<ui-field-error [id]="id + '-error'">{{ message }}</ui-field-error>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class IncomeShareValue {
	readonly label = input.required<string>();
	readonly unit = model.required<ShareType>();
	readonly valueField = input.required<FieldTree<string>>();

	protected readonly id = `income-share-value-${nextIncomeShareValueId++}`;
	protected readonly unitOptions = UNIT_OPTIONS;
	protected readonly shownError = shownError;

	private readonly valueInput =
		viewChild.required<ElementRef<HTMLInputElement>>("valueInput");

	focus() {
		this.valueInput().nativeElement.focus();
	}
}
