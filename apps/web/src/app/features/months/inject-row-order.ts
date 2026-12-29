import { moveItemInArray } from "@angular/cdk/drag-drop";
import { inject } from "@angular/core";

import { injectOrderSaves } from "./inject-order-saves";
import { type RowOrderOptions } from "./inject-row-order.model";
import { sortedByOrder } from "./section-order";
import { TransactionsService } from "./transactions";

const ORDER_FAILED_MESSAGE =
	"No se pudo guardar el orden de los asientos. Inténtalo de nuevo.";

export function injectRowOrder({ month, rows, saved }: RowOrderOptions) {
	const service = inject(TransactionsService);
	const { orders, save } = injectOrderSaves({
		month,
		loaded: rows,
		failedMessage: ORDER_FAILED_MESSAGE,
		send: (target, ids) =>
			service.reorderSection(target.month, target.key, ids),
		saved
	});

	function move(sectionId: string, rowId: string, toIndex: number) {
		const sectionRows = (rows() ?? []).filter(
			row => row.sectionId === sectionId
		);
		const ids = sortedByOrder(
			sectionRows,
			orders().get(sectionId) ?? []
		).map(({ id }) => id);
		const fromIndex = ids.indexOf(rowId);
		if (fromIndex === -1) {
			return;
		}
		moveItemInArray(ids, fromIndex, toIndex);
		save({ month: month(), key: sectionId }, ids);
	}

	return { orders, move };
}
