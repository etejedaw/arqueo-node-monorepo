import { Pipe, type PipeTransform } from "@angular/core";

import { type SectionType } from "../../core/models";
import { formatMoney } from "./money";
import { injectPrivateMoney } from "./private-money";

@Pipe({ name: "money", pure: false })
export class MoneyPipe implements PipeTransform {
	private readonly money = injectPrivateMoney();

	transform(value: number): string {
		return this.money.format(value);
	}
}

@Pipe({ name: "signedMoney", pure: false })
export class SignedMoneyPipe implements PipeTransform {
	private readonly money = injectPrivateMoney();

	transform(value: number, type: SectionType): string {
		return this.money.formatSigned(value, type);
	}
}

@Pipe({ name: "alwaysVisibleMoney" })
export class AlwaysVisibleMoneyPipe implements PipeTransform {
	transform(value: number): string {
		return formatMoney(value);
	}
}
