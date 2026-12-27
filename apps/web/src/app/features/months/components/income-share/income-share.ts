import {
	ChangeDetectionStrategy,
	Component,
	input,
	linkedSignal,
	model,
	viewChild
} from "@angular/core";
import { type FieldTree } from "@angular/forms/signals";

import { type ShareType } from "../../../../core/models";
import { UiSwitch } from "../../../../shared/ui";
import { IncomeShareValue } from "../income-share-value/income-share-value";

const DEFAULT_UNIT: ShareType = "percent";

@Component({
	selector: "app-income-share",
	imports: [IncomeShareValue, UiSwitch],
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
			<app-income-share-value
				class="mt-2"
				label="¿Cuánto es tuyo?"
				[unit]="unit()"
				[valueField]="valueField()"
				(unitChange)="shareType.set($event)"
			/>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class IncomeShare {
	readonly label = input.required<string>();
	readonly shareType = model.required<ShareType | null>();
	readonly valueField = input.required<FieldTree<string>>();

	protected readonly unit = linkedSignal<ShareType | null, ShareType>({
		source: this.shareType,
		computation: (type, previous) => type ?? previous?.value ?? DEFAULT_UNIT
	});

	private readonly shareValue = viewChild(IncomeShareValue);

	focus() {
		this.shareValue()?.focus();
	}

	protected toggle(isShared: boolean) {
		this.shareType.set(isShared ? this.unit() : null);
	}
}
