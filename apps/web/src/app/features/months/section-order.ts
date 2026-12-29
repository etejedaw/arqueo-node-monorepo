import { moveItemInArray } from "@angular/cdk/drag-drop";

import { type Section } from "../../core/models";
import { type MonthData } from "./month-view.model";

export function orderAfterMove(
	sections: readonly Section[],
	sectionId: string,
	toIndex: number
): string[] {
	const type = sections.find(({ id }) => id === sectionId)?.type;
	const column = sections
		.filter(section => section.type === type)
		.map(({ id }) => id);
	moveItemInArray(column, column.indexOf(sectionId), toIndex);

	let nextInColumn = 0;
	return sections.map(section =>
		section.type === type ? column[nextInColumn++] : section.id
	);
}

export function sortedByOrder<Item extends { id: string }>(
	items: readonly Item[],
	order: readonly string[]
): Item[] {
	const positions = new Map(order.map((id, index) => [id, index]));
	const positionOf = ({ id }: Item) => positions.get(id) ?? order.length;

	return [...items].sort((a, b) => positionOf(a) - positionOf(b));
}

export function inRowOrder(
	data: MonthData,
	orders: ReadonlyMap<string, readonly string[]>
): MonthData {
	if (orders.size === 0) {
		return data;
	}
	return {
		...data,
		rows: sortedByOrder(data.rows, [...orders.values()].flat())
	};
}

export function inSectionOrder(
	data: MonthData,
	order: readonly string[] | null
): MonthData {
	if (!order) {
		return data;
	}
	return {
		...data,
		sections: sortedByOrder(data.sections, order),
		summary: {
			...data.summary,
			sections: sortedByOrder(data.summary.sections, order)
		}
	};
}
