import {
	booleanAttribute,
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input
} from "@angular/core";

import { type SummaryPayment } from "../../../../core/models";
import { AmountsService } from "../../../../core/services/amounts";
import { injectPrivateMoney } from "../../../../shared/utils/private-money";
import { type PaymentStateView } from "./payment-state.model";

@Component({
	selector: "app-payment-state",
	template: `
		@if (state(); as current) {
			<span
				class="inline-flex items-start gap-1.5 font-medium tabular-nums"
				[class]="current.tone"
			>
				<span
					aria-hidden="true"
					class="material-icons shrink-0 !text-base !leading-[1.3]"
					>{{ current.icon }}</span
				>
				<span class="min-w-0">{{ current.text }}</span>
			</span>
		}
	`,
	host: { class: "block empty:hidden" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentState {
	private readonly money = injectPrivateMoney();
	private readonly amounts = inject(AmountsService);

	readonly payment = input.required<SummaryPayment>();
	readonly versionNumber = input<number | null>(null);
	readonly compact = input(false, { transform: booleanAttribute });

	protected readonly state = computed<PaymentStateView | null>(() => {
		const { status } = this.payment();
		if (status === "unpaid") {
			return null;
		}
		if (status === "paid") {
			return {
				icon: "check_circle",
				text: "Pagado",
				tone: "text-success"
			};
		}
		if (this.amounts.hidden()) {
			return {
				icon: "info",
				text: "Pago con diferencia",
				tone: "text-fg-secondary"
			};
		}
		return status === "underpaid"
			? {
					icon: "timelapse",
					text: this.compact()
						? `Faltan ${this.difference()}`
						: `${this.paidText()}, faltan ${this.difference()}`,
					tone: "text-warning"
				}
			: {
					icon: "add_circle_outline",
					text: this.compact()
						? `${this.difference()} a favor`
						: `${this.paidText()}, ${this.difference()} a su favor`,
					tone: "text-brand"
				};
	});

	private paidText(): string {
		const version = this.versionNumber();
		const paid = `Pagó ${this.money.format(this.payment().paid)}`;
		return version === null ? paid : `${paid} (versión ${version})`;
	}

	private difference(): string {
		return this.money.format(Math.abs(this.payment().pending));
	}
}
