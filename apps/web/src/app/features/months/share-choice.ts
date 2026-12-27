import { type ShareType } from "../../core/models";
import { parseCountText } from "../../shared/utils/amount-text";
import { type ShareBody } from "./share-choice.model";

const MAX_PERCENT = 100;
const PERCENT_BASE = 100n;
const HALF_PERCENT_BASE = PERCENT_BASE / 2n;

export function shareBody(
	type: ShareType | null,
	valueText: string
): ShareBody {
	if (type === null) {
		return { shareType: null, shareValue: null };
	}
	return { shareType: type, shareValue: parseCountText(valueText) };
}

export function shareValueError(
	type: ShareType | null,
	valueText: string
): string | null {
	if (type === null) {
		return null;
	}
	const value = parseCountText(valueText);
	if (value === null) {
		return type === "percent"
			? "Escribe un porcentaje entero, de 0 a 100."
			: "Escribe un monto entero en pesos.";
	}
	if (type === "percent" && value > MAX_PERCENT) {
		return "El porcentaje va de 0 a 100.";
	}
	return null;
}

export function leavesRest(type: ShareType, valueText: string): boolean {
	return type === "fixed" || parseCountText(valueText) !== MAX_PERCENT;
}

export function previewShare(
	amount: number,
	type: ShareType | null,
	valueText: string
): number | null {
	if (type === null) {
		return amount;
	}
	const value = parseCountText(valueText);
	if (value === null || shareValueError(type, valueText)) {
		return null;
	}
	return type === "percent"
		? percentShare(amount, value)
		: fixedShare(amount, value);
}

function percentShare(amount: number, percent: number): number {
	const product = BigInt(amount) * BigInt(percent);
	const magnitude = product < 0n ? -product : product;
	const rounded = (magnitude + HALF_PERCENT_BASE) / PERCENT_BASE;
	return Number(product < 0n ? -rounded : rounded);
}

function fixedShare(amount: number, value: number): number {
	const share = Math.min(value, Math.abs(amount));
	return amount < 0 ? 0 - share : share;
}
