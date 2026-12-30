import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input
} from "@angular/core";

import { APP_LOCALE } from "../../../../core/locale/app-locale";
import { type LastSummaryEmail } from "../../../../core/models";
import { todayInSantiago } from "../../../../shared/utils/month-calendar";

const SHORT_DAY = {
	timeZone: "America/Santiago",
	day: "numeric",
	month: "short"
} as const;
const DAY = new Intl.DateTimeFormat(APP_LOCALE, SHORT_DAY);
const DAY_WITH_YEAR = new Intl.DateTimeFormat(APP_LOCALE, {
	...SHORT_DAY,
	year: "numeric"
});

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
		return `Enviado el ${formatSentDay(new Date(sentAt))} a ${to}${copies}`;
	});
}

function formatSentDay(sentAt: Date): string {
	const isThisYear = todayInSantiago(sentAt).year === todayInSantiago().year;
	return (isThisYear ? DAY : DAY_WITH_YEAR).format(sentAt);
}
