export interface SectionRowView {
	transactionId: string;
	description: string;
	total: number;
	amount: number;
	itemAmounts: Map<string, number[]>;
}
