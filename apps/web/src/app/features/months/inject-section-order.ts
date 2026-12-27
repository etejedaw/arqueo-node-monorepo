import { HttpErrorResponse } from "@angular/common/http";
import { effect, inject, linkedSignal, untracked } from "@angular/core";

import { type MonthRef } from "../../core/models";
import { ToastService } from "../../core/services/toast";
import { reportHttpFailure } from "../../core/utils/http-failure";
import { isSameMonth, monthPath } from "../../shared/utils/month-calendar";
import {
	type SectionOrderOptions,
	type SectionOrderSave
} from "./inject-section-order.model";
import { orderAfterMove, sortedByOrder } from "./section-order";
import { SectionsService } from "./sections";

const ORDER_FAILED_MESSAGE =
	"No se pudo guardar el orden de las secciones. Inténtalo de nuevo.";
const OUTDATED_STATUSES: readonly number[] = [404, 409];

function isOutdated(error: unknown): boolean {
	return (
		error instanceof HttpErrorResponse &&
		OUTDATED_STATUSES.includes(error.status)
	);
}

export function injectSectionOrder(options: SectionOrderOptions) {
	const service = inject(SectionsService);
	const toast = inject(ToastService);
	const saves = new Map<string, SectionOrderSave>();
	const order = linkedSignal<MonthRef, readonly string[] | null>({
		source: options.month,
		computation: month => saves.get(monthPath(month))?.latest ?? null
	});

	effect(() => {
		options.sections();
		untracked(() => {
			if (!saves.has(monthPath(options.month()))) {
				order.set(null);
			}
		});
	});

	function send(save: SectionOrderSave) {
		const sent = save.latest;
		service.reorder(save.month, sent).subscribe({
			next: () => {
				save.confirmed = sent;
				if (save.latest !== sent) {
					send(save);
					return;
				}
				finish(save, true);
			},
			error: (error: unknown) => {
				reportHttpFailure(toast, error, ORDER_FAILED_MESSAGE);
				const outdated = isOutdated(error);
				if (save.latest !== sent && !outdated) {
					send(save);
					return;
				}
				finish(save, outdated || save.confirmed !== null);
			}
		});
	}

	function finish(save: SectionOrderSave, reload: boolean) {
		saves.delete(monthPath(save.month));
		if (!isSameMonth(save.month, options.month())) {
			return;
		}
		order.set(save.confirmed);
		if (reload) {
			options.saved();
		}
	}

	function move(sectionId: string, toIndex: number) {
		const sections = options.sections();
		if (!sections) {
			return;
		}
		const latest = orderAfterMove(
			sortedByOrder(sections, order() ?? []),
			sectionId,
			toIndex
		);
		order.set(latest);
		const month = options.month();
		const pending = saves.get(monthPath(month));
		if (pending) {
			pending.latest = latest;
			return;
		}
		const save: SectionOrderSave = { month, latest, confirmed: null };
		saves.set(monthPath(month), save);
		send(save);
	}

	return { order: order.asReadonly(), move };
}
