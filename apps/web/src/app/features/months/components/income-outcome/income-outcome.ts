import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input
} from "@angular/core";

import { AlwaysVisibleMoneyPipe } from "../../../../shared/utils/money-pipe";
import { passesRestToAnother } from "../../income-debt";
import { type IncomeParts, type OutcomeLine } from "./income-outcome.model";

const UNKNOWN_CONTACT = "un contacto";

function debtLine(name: string | null, owed: number): OutcomeLine {
	return owed > 0
		? {
				label: `${name ?? "Un contacto"} te debe`,
				amount: owed,
				tone: "income"
			}
		: {
				label: `Le debes a ${name ?? UNKNOWN_CONTACT}`,
				amount: -owed,
				tone: "expense"
			};
}

function outcomeLines(parts: IncomeParts): readonly OutcomeLine[] {
	const { amount, myShare, debtorId, restOwnerId } = parts;
	const passesRest = passesRestToAnother(debtorId, restOwnerId);
	const debtorOwes = debtorId === "" ? 0 : passesRest ? amount : myShare;
	const rest = passesRest ? amount - myShare : 0;
	const lines: OutcomeLine[] = [];
	if (debtorOwes !== 0) {
		lines.push(debtLine(parts.debtorName, debtorOwes));
	}
	if (rest !== 0) {
		lines.push(debtLine(parts.restOwnerName, -rest));
	}
	return [
		...lines,
		{ label: "Queda para ti", amount: myShare, tone: "neutral" }
	];
}

@Component({
	selector: "app-income-outcome",
	imports: [AlwaysVisibleMoneyPipe],
	template: `
		<h3
			class="m-0 mb-1 font-sans text-compact font-medium tracking-normal text-fg-secondary"
		>
			Cómo queda
		</h3>
		<div aria-live="polite">
			@if (parts()) {
				<dl class="m-0 divide-y divide-line">
					@for (line of lines(); track line.label) {
						<div
							class="flex items-baseline justify-between gap-4 py-2 last:pb-0"
						>
							<dt class="min-w-0 break-words">
								{{ line.label }}
							</dt>
							<dd
								class="m-0 flex-none font-semibold tabular-nums"
								[class.text-income]="line.tone === 'income'"
								[class.text-expense]="line.tone === 'expense'"
							>
								{{ line.amount | alwaysVisibleMoney }}
							</dd>
						</div>
					}
				</dl>
			} @else {
				<p class="m-0 text-xs text-fg-muted">{{ pendingText() }}</p>
			}
		</div>
	`,
	host: {
		class: "block rounded-card border border-line-hover px-4 py-3.5",
		role: "group",
		"aria-label": "Cómo queda"
	},
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class IncomeOutcome {
	readonly parts = input.required<IncomeParts | null>();
	readonly pendingText = input.required<string>();

	protected readonly lines = computed(() => {
		const parts = this.parts();
		return parts ? outcomeLines(parts) : [];
	});
}
