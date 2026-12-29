import { computed, inject } from "@angular/core";

import { monthPath } from "../../shared/utils/month-calendar";
import { injectOrderSaves } from "./inject-order-saves";
import { type SectionOrderOptions } from "./inject-section-order.model";
import { orderAfterMove, sortedByOrder } from "./section-order";
import { SectionsService } from "./sections";

const ORDER_FAILED_MESSAGE =
	"No se pudo guardar el orden de las secciones. Inténtalo de nuevo.";

export function injectSectionOrder({
	month,
	sections,
	saved
}: SectionOrderOptions) {
	const service = inject(SectionsService);
	const { orders, save } = injectOrderSaves({
		month,
		loaded: sections,
		failedMessage: ORDER_FAILED_MESSAGE,
		send: (target, ids) => service.reorder(target.month, ids),
		saved
	});
	const order = computed(() => orders().get(monthPath(month())) ?? null);

	function move(sectionId: string, toIndex: number) {
		const loaded = sections();
		if (!loaded) {
			return;
		}
		save(
			{ month: month(), key: monthPath(month()) },
			orderAfterMove(
				sortedByOrder(loaded, order() ?? []),
				sectionId,
				toIndex
			)
		);
	}

	return { order, move };
}
