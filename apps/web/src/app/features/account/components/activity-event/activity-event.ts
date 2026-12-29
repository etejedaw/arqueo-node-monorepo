import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input
} from "@angular/core";
import { RouterLink } from "@angular/router";

import { APP_LOCALE } from "../../../../core/locale/app-locale";
import {
	type ActivityEvent,
	type AuditedEvent,
	type SecurityEventPerson
} from "../../../../core/models";
import {
	AUDITED_REUSE_ADVICE,
	auditedEventTitle,
	OWN_REUSE_ADVICE,
	ownEventTitle,
	securityEventLook
} from "../../security-event-text";
import { describeDevice } from "../../session-device";

const EVENT_MOMENT = new Intl.DateTimeFormat(APP_LOCALE, {
	timeZone: "America/Santiago",
	day: "numeric",
	month: "long",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23"
});
const DELETED_ACCOUNT = "Cuenta borrada";
const ICON_CLASSES = {
	neutral: "bg-tint text-fg-secondary",
	warning: "bg-warning-subtle text-warning",
	danger: "bg-danger/8 text-danger"
} as const;

@Component({
	selector: "app-activity-event",
	imports: [RouterLink],
	templateUrl: "./activity-event.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ActivityEventRow {
	readonly event = input.required<ActivityEvent | AuditedEvent>();

	protected readonly audited = computed(() => {
		const event = this.event();
		return "account" in event ? event : null;
	});
	protected readonly look = computed(() =>
		securityEventLook(this.event().type)
	);
	protected readonly iconClass = computed(
		() => ICON_CLASSES[this.look().tone]
	);
	protected readonly title = computed(() =>
		this.audited()
			? auditedEventTitle(this.event())
			: ownEventTitle(this.event())
	);
	protected readonly isReuse = computed(
		() => this.event().type === "refresh_token_reused"
	);
	protected readonly advice = computed(() =>
		this.audited() ? AUDITED_REUSE_ADVICE : OWN_REUSE_ADVICE
	);
	protected readonly moment = computed(() =>
		EVENT_MOMENT.format(new Date(this.event().createdAt))
	);
	protected readonly account = computed(() => {
		const event = this.audited();
		if (!event) {
			return null;
		}
		if (event.account) {
			return personLabel(event.account);
		}
		return event.accountDeleted
			? DELETED_ACCOUNT
			: `${event.email} (sin cuenta)`;
	});
	protected readonly performer = computed(() => {
		const event = this.audited();
		if (!event) {
			return this.event().byAdmin ? "un administrador" : null;
		}
		if (event.actor) {
			return event.actor.id === event.account?.id
				? null
				: personLabel(event.actor);
		}
		return event.actorDeleted && !event.accountDeleted
			? "una cuenta borrada"
			: null;
	});
	protected readonly origin = computed(() => {
		const { ip, userAgent } = this.event();
		return ip || userAgent
			? [describeDevice(userAgent).name, ip].filter(Boolean).join(" · ")
			: null;
	});
}

function personLabel({ name, email }: SecurityEventPerson): string {
	return `${name} (${email})`;
}
