import {
	ChangeDetectionStrategy,
	Component,
	type ElementRef,
	input,
	linkedSignal,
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
	type UiSegmentedOption,
	UiSwitch
} from "../../../../shared/ui";
import { shownError } from "../../../../shared/utils/field-error";

const DEFAULT_UNIT: ShareType = "percent";

const UNIT_OPTIONS: readonly UiSegmentedOption<ShareType>[] = [
	{ value: "percent", label: "Porcentaje", icon: "percent" },
	{ value: "fixed", label: "Monto en pesos", icon: "attach_money" }
];

let nextIncomeShareId = 0;

@Component({
	selector: "app-income-share",
	imports: [
		FormField,
		UiFieldError,
		UiFieldLabel,
		UiInput,
		UiSegmentedControl,
		UiSwitch
	],
	template: `
		<div class="flex min-h-[44px] items-center justify-between gap-3">
			<p class="m-0" aria-hidden="true">{{ label() }}</p>
			<ui-switch
				[ariaLabel]="label()"
				[checked]="shareType() !== null"
				(checkedChange)="toggle($event)"
			/>
		</div>
		@if (shareType() !== null) {
			<div class="mt-2">
				<label uiFieldLabel [for]="id">¿Cuánto es tuyo?</label>
				<div class="flex items-center gap-2">
					<input
						#valueInput
						uiInput
						inputmode="numeric"
						autocomplete="off"
						class="min-w-0 flex-1 tabular-nums"
						[id]="id"
						[formField]="valueField()"
						[attr.aria-invalid]="
							shownError(valueField()()) ? true : null
						"
						[attr.aria-describedby]="
							shownError(valueField()()) ? id + '-error' : null
						"
					/>
					<ui-segmented-control
						class="flex-none"
						iconOnly
						label="Unidad de lo que es tuyo"
						[options]="unitOptions"
						[value]="unit()"
						(valueChange)="shareType.set($event)"
					/>
				</div>
				@if (shownError(valueField()()); as message) {
					<ui-field-error [id]="id + '-error'">{{
						message
					}}</ui-field-error>
				}
			</div>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class IncomeShare {
	readonly label = input.required<string>();
	readonly shareType = model.required<ShareType | null>();
	readonly valueField = input.required<FieldTree<string>>();

	protected readonly id = `income-share-${nextIncomeShareId++}`;
	protected readonly unitOptions = UNIT_OPTIONS;
	protected readonly shownError = shownError;
	protected readonly unit = linkedSignal<ShareType | null, ShareType>({
		source: this.shareType,
		computation: (type, previous) => type ?? previous?.value ?? DEFAULT_UNIT
	});

	private readonly valueInput =
		viewChild<ElementRef<HTMLInputElement>>("valueInput");

	focus() {
		this.valueInput()?.nativeElement.focus();
	}

	protected toggle(isShared: boolean) {
		this.shareType.set(isShared ? this.unit() : null);
	}
}
