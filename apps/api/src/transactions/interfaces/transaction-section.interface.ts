export interface TransactionSection {
	id: string;
	periodId: string;
	code: string;
	type: "income" | "expense";
	shareValue: number;
	recurringByDefault: boolean;
}
