import { HttpErrorResponse } from "@angular/common/http";
import { effect, inject, signal, untracked } from "@angular/core";

import { type Transaction } from "../../core/models";
import { ToastService } from "../../core/services/toast";
import { reportHttpFailure } from "../../core/utils/http-failure";
import { type PaidToggleOptions } from "./inject-paid-toggle.model";
import { TransactionsService } from "./transactions";

const PAID_FAILED_MESSAGE = "No se pudo marcar el asiento. Inténtalo de nuevo.";
const SECTION_PAID_FAILED_MESSAGE =
	"No se pudieron marcar los asientos. Inténtalo de nuevo.";
const NOT_FOUND_STATUS = 404;

export function injectPaidToggle(options: PaidToggleOptions) {
	const transactions = inject(TransactionsService);
	const toast = inject(ToastService);
	const inFlight = signal<ReadonlySet<string>>(new Set());
	const requested = signal<ReadonlyMap<string, boolean>>(new Map());

	effect(() => {
		options.rows();
		untracked(() => {
			const pending = inFlight();
			requested.update(
				current =>
					new Map([...current].filter(([id]) => pending.has(id)))
			);
		});
	});

	function start(rows: readonly Transaction[]) {
		inFlight.update(
			current => new Set([...current, ...rows.map(({ id }) => id)])
		);
	}

	function settle(rows: readonly Transaction[]) {
		const settled = new Set(rows.map(({ id }) => id));
		inFlight.update(
			current => new Set([...current].filter(id => !settled.has(id)))
		);
	}

	function request(rows: readonly Transaction[], paid: boolean) {
		requested.update(
			current =>
				new Map([
					...current,
					...rows.map(({ id }) => [id, paid] as const)
				])
		);
	}

	function forget(rows: readonly Transaction[]) {
		const forgotten = new Set(rows.map(({ id }) => id));
		requested.update(
			current =>
				new Map([...current].filter(([id]) => !forgotten.has(id)))
		);
	}

	function reportFailure(error: unknown, message: string) {
		reportHttpFailure(toast, error, message);
		if (
			error instanceof HttpErrorResponse &&
			error.status === NOT_FOUND_STATUS
		) {
			options.saved();
		}
	}

	function toggle(row: Transaction, paid: boolean) {
		if (inFlight().has(row.id)) {
			return;
		}
		start([row]);
		request([row], paid);
		transactions.update(options.month(), row.id, { paid }).subscribe({
			next: () => {
				settle([row]);
				options.saved();
			},
			error: (error: unknown) => {
				settle([row]);
				forget([row]);
				reportFailure(error, PAID_FAILED_MESSAGE);
			}
		});
	}

	function markSectionPaid(sectionId: string, rows: readonly Transaction[]) {
		const unpaid = rows.filter(row => !isPaid(row));
		if (unpaid.length === 0 || rows.some(isSaving)) {
			return;
		}
		start(rows);
		request(unpaid, true);
		transactions.markSectionPaid(options.month(), sectionId).subscribe({
			next: () => {
				settle(rows);
				options.saved();
			},
			error: (error: unknown) => {
				settle(rows);
				forget(unpaid);
				reportFailure(error, SECTION_PAID_FAILED_MESSAGE);
			}
		});
	}

	function isPaid(row: Transaction): boolean {
		return requested().get(row.id) ?? row.paid;
	}

	function isSaving(row: Transaction): boolean {
		return inFlight().has(row.id);
	}

	return { toggle, markSectionPaid, isPaid, isSaving };
}

export type PaidToggle = ReturnType<typeof injectPaidToggle>;
