import { isDeepStrictEqual } from "node:util";

import type { NoticeRow } from "../interfaces/notice-row.interface";

export function rowsOfSection(
	rows: NoticeRow[],
	sectionId: string
): NoticeRow[] {
	return rows.filter(row => row.sectionId === sectionId).map(toNoticeRow);
}

export function haveSameAmounts(
	before: NoticeRow[],
	after: NoticeRow[]
): boolean {
	return isDeepStrictEqual(amountsById(before), amountsById(after));
}

function amountsById(rows: NoticeRow[]): Map<string, unknown[]> {
	return new Map(
		rows.map(
			({ id, amount, myShare, contactId, splitContactId, items }) => [
				id,
				[
					amount,
					myShare,
					contactId,
					splitContactId,
					new Map(
						items.map(item => [
							item.id,
							[item.amount, item.myShare]
						])
					)
				]
			]
		)
	);
}

function toNoticeRow({
	id,
	sectionId,
	description,
	date,
	amount,
	myShare,
	contactId,
	splitContactId,
	installment,
	items
}: NoticeRow): NoticeRow {
	return {
		id,
		sectionId,
		description,
		date,
		amount,
		myShare,
		contactId,
		splitContactId,
		installment: installment && {
			number: installment.number,
			total: installment.total
		},
		items: items.map(item => ({
			id: item.id,
			description: item.description,
			date: item.date,
			amount: item.amount,
			myShare: item.myShare
		}))
	};
}
