import { ChangeDetectionStrategy, Component, input } from "@angular/core";

import { type PasswordRule } from "./ui-password-rules.model";

@Component({
	selector: "ui-password-rules",
	template: `
		<ul class="m-0 mt-2.5 flex list-none flex-col gap-1.5 p-0">
			@for (rule of rules(); track rule.label) {
				<li
					class="flex items-center gap-2 text-caption transition-colors"
					[class]="
						rule.isMet
							? 'text-success'
							: highlightPending()
								? 'text-danger'
								: 'text-fg-muted'
					"
				>
					<span aria-hidden="true" class="material-icons text-base">{{
						rule.isMet ? "check_circle" : "radio_button_unchecked"
					}}</span>
					<span
						>{{ rule.label }}
						<span class="sr-only">{{
							rule.isMet ? "(cumplido)" : "(pendiente)"
						}}</span></span
					>
				</li>
			}
		</ul>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiPasswordRules {
	readonly rules = input.required<readonly PasswordRule[]>();
	readonly highlightPending = input(false);
}
