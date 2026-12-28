import type { NoticeInstallment } from "./notice-installment.interface";
import type { NoticeRowItem } from "./notice-row-item.interface";

export interface NoticeRow {
	id: string;
	sectionId: string;
	description: string;
	date: string | null;
	amount: number;
	myShare: number;
	contactId: string | null;
	splitContactId: string | null;
	installment: NoticeInstallment | null;
	items: NoticeRowItem[];
}
