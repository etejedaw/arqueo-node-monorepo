import type { SummaryInstallment } from "./summary-installment.interface";
import type { SummaryLineItem } from "./summary-line-item.interface";

export interface SummaryLine {
	transactionId: string;
	sectionId: string;
	sectionName: string;
	sectionType: "income" | "expense";
	description: string;
	date: string | null;
	amount: number;
	installment: SummaryInstallment | null;
	items: SummaryLineItem[];
}
