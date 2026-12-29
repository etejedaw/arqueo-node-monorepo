import { HttpErrorResponse } from "@angular/common/http";
import { effect, inject, signal, untracked } from "@angular/core";

import { ToastService } from "../../core/services/toast";
import { reportHttpFailure } from "../../core/utils/http-failure";
import { isSameMonth } from "../../shared/utils/month-calendar";
import {
	type OrderSave,
	type OrderSavesOptions,
	type OrderTarget
} from "./inject-order-saves.model";

const OUTDATED_STATUSES: readonly number[] = [404, 409];

function isOutdated(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse &&
		OUTDATED_STATUSES.includes(error.status)
	);
}

export function injectOrderSaves(options: OrderSavesOptions) {
	const toast = inject(ToastService);
	const saves = new Map<string, OrderSave>();
	const orders = signal<ReadonlyMap<string, readonly string[]>>(new Map());

	effect(() => {
		options.loaded();
		untracked(() =>
			orders.update(
				current =>
					new Map([...current].filter(([key]) => saves.has(key)))
			)
		);
	});

	function show(key: string, order: readonly string[] | null) {
		orders.update(current => {
			const next = new Map(current);
			if (order) {
				next.set(key, order);
			} else {
				next.delete(key);
			}
			return next;
		});
	}

	function send(save: OrderSave) {
		const sent = save.latest;
		options.send(save, sent).subscribe({
			next: () => {
				save.confirmed = sent;
				if (save.latest !== sent) {
					send(save);
					return;
				}
				finish(save, true);
			},
			error: (error: unknown) => {
				reportHttpFailure(toast, error, options.failedMessage);
				const outdated = isOutdated(error);
				if (save.latest !== sent && !outdated) {
					send(save);
					return;
				}
				finish(save, outdated || save.confirmed !== null);
			}
		});
	}

	function finish(save: OrderSave, reload: boolean) {
		saves.delete(save.key);
		const isShown = isSameMonth(save.month, options.month());
		show(save.key, isShown ? save.confirmed : null);
		if (isShown && reload) {
			options.saved();
		}
	}

	function save(target: OrderTarget, latest: readonly string[]) {
		show(target.key, latest);
		const pending = saves.get(target.key);
		if (pending) {
			pending.latest = latest;
			return;
		}
		const started: OrderSave = { ...target, latest, confirmed: null };
		saves.set(target.key, started);
		send(started);
	}

	return { orders: orders.asReadonly(), save };
}
