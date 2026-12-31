import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input
} from "@angular/core";

import { type LastSummaryEmail } from "../../../../core/models";
import { formatEventDay } from "../../event-day";

@Component({
	selector: "app-last-email",
	template: `
		<p class="m-0 wrap-anywhere">{{ delivery() }}</p>
		@if (sent().hasChanged) {
			<p class="m-0 mt-0.5 font-medium text-fg-secondary">
				El resumen cambió desde entonces
			</p>
		}
	`,
	host: { class: "block min-w-0 max-w-full text-xs text-fg-muted" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class LastEmail {
	readonly sent = input.required<LastSummaryEmail>();

	protected readonly delivery = computed(() => {
		const { sentAt, to, cc } = this.sent();
		const copies = cc.length > 0 ? `, con copia a ${cc.join(", ")}` : "";
		return `Enviado el ${formatEventDay(sentAt)} a ${to}${copies}`;
	});
}
