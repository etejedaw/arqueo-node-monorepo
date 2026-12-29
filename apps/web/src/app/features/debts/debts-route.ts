import { type UrlMatchResult, type UrlSegment } from "@angular/router";

import { type MonthRef } from "../../core/models";
import { parseMonth } from "../../shared/utils/month-calendar";

const DEBTS_SEGMENT = "debts";
const CREDITOR_SEGMENTS = 2;
const MONTH_SEGMENTS = 4;
// 7f1c2f0e-3b5a-4c1d-9e2f-0a1b2c3d4e5f
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function creditorPath(segments: UrlSegment[]): UrlMatchResult | null {
	const [root, creditorId, year, month] = segments;
	if (root?.path !== DEBTS_SEGMENT || !UUID.test(creditorId?.path ?? "")) {
		return null;
	}
	if (segments.length === CREDITOR_SEGMENTS) {
		return { consumed: segments, posParams: { creditorId } };
	}
	return segments.length === MONTH_SEGMENTS &&
		parseMonth(year.path, month.path)
		? { consumed: segments, posParams: { creditorId, year, month } }
		: null;
}

export function creditorUrl(creditorId: string): string {
	return `/${DEBTS_SEGMENT}/${creditorId}`;
}

export function debtUrl(creditorId: string, { year, month }: MonthRef): string {
	return `${creditorUrl(creditorId)}/${year}/${month}`;
}
