export type MonthId = "december" | "january";
export type PageId = "income" | "expense";

export interface IncomeRow {
	id: string;
	description: string;
	installment?: string;
	amount: number;
	owedByAna?: boolean;
	recurring?: boolean;
	isNew?: boolean;
}

export interface ExpenseRow {
	id: string;
	description: string;
	installment?: string;
	amount: number;
	paid: boolean;
	recurring?: boolean;
	isNew?: boolean;
}

export interface IncomeSection {
	name: string;
	rows: IncomeRow[];
}

export interface ExpenseSection {
	name: string;
	shared?: boolean;
	rows: ExpenseRow[];
}

export interface Month {
	name: string;
	year: number;
	income: IncomeSection[];
	expenses: ExpenseSection[];
}

export interface LedgerState {
	months: Record<MonthId, Month>;
	monthId: MonthId;
	sharePercent: number;
	view: "month" | "ana";
	page: PageId;
	theme: "dia" | "noche";
	collapsed: Set<string>;
	januaryCreated: boolean;
}

export interface LedgerTotals {
	income: number;
	expenses: number;
	balance: number;
	pending: number;
	paidCount: number;
	expenseCount: number;
	anaShared: number;
	anaTotal: number;
}
