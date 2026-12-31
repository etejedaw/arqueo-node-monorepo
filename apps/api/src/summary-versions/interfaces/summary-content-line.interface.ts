import type { SummaryContentInstallment } from "./summary-content-installment.interface";
import type { SummaryContentItem } from "./summary-content-item.interface";

export interface SummaryContentLine {
	transactionId: string;
	sectionType: "income" | "expense";
	description: string;
	date: string | null;
	installment: SummaryContentInstallment | null;
	amount: number;
	items: SummaryContentItem[];
}
