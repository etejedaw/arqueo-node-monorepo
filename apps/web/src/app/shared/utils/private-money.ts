import { inject } from "@angular/core";

import { AmountsService } from "../../core/services/amounts";
import { formatMoney, formatSignedMoney } from "./money";
import { type PrivateMoney } from "./private-money.model";

export const HIDDEN_AMOUNT = "$ •••••";
const SPOKEN_HIDDEN_AMOUNT = "monto oculto";

export function injectPrivateMoney(): PrivateMoney {
	const { hidden } = inject(AmountsService);
	return {
		format: value => (hidden() ? HIDDEN_AMOUNT : formatMoney(value)),
		formatSigned: (value, type) =>
			hidden() ? HIDDEN_AMOUNT : formatSignedMoney(value, type),
		formatSpoken: value =>
			hidden() ? SPOKEN_HIDDEN_AMOUNT : formatMoney(value)
	};
}
