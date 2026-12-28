import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output
} from "@angular/core";

import { type MonthRef, type Period } from "../../../../core/models";
import { UiButton, UiEmptyState } from "../../../../shared/ui";
import { monthLabel } from "../../../../shared/utils/month-calendar";
import { monthCreationHint } from "../../month-creation-hint";

@Component({
	selector: "app-missing-month",
	imports: [UiButton, UiEmptyState],
	template: `
		<ui-empty-state
			class="rounded-page border border-line-hover bg-surface"
			icon="event_note"
			[heading]="label() + ' todavía no existe'"
			[hint]="hint()"
		>
			<button
				uiButton
				type="button"
				[attr.aria-busy]="creating() || null"
				(click)="onCreate()"
			>
				<span aria-hidden="true" class="material-icons text-lg"
					>add</span
				>
				{{
					creating()
						? "Creando " + lowerLabel() + "…"
						: "Crear " + lowerLabel()
				}}
			</button>
		</ui-empty-state>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MissingMonth {
	readonly month = input.required<MonthRef>();
	readonly periods = input<readonly Period[] | null>(null);
	readonly creating = input(false);
	readonly create = output<void>();

	protected readonly label = computed(() => monthLabel(this.month()));
	protected readonly lowerLabel = computed(() => this.label().toLowerCase());
	protected readonly hint = computed(() =>
		monthCreationHint(this.month(), this.periods())
	);

	protected onCreate() {
		if (this.creating()) {
			return;
		}
		this.create.emit();
	}
}
