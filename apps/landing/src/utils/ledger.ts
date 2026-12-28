import type {
	ExpenseRow,
	ExpenseSection,
	LedgerState,
	LedgerTotals,
	Month
} from "./ledger.model";

const pesos = new Intl.NumberFormat("es-CL");

export function money(amount: number): string {
	const sign = amount < 0 ? "−" : "";
	return `${sign}$${pesos.format(Math.abs(amount))}`;
}

export function currentMonth(state: LedgerState): Month {
	return state.months[state.monthId];
}

export function ownShare(
	row: ExpenseRow,
	section: ExpenseSection,
	sharePercent: number
): number {
	return section.shared
		? Math.round((row.amount * sharePercent) / 100)
		: row.amount;
}

export function sectionShare(
	section: ExpenseSection,
	sharePercent: number
): number {
	return sum(section.rows.map(row => ownShare(row, section, sharePercent)));
}

export function ledgerTotals(state: LedgerState): LedgerTotals {
	const month = currentMonth(state);
	const incomeRows = month.income.flatMap(section => section.rows);
	const expenses = month.expenses.flatMap(section =>
		section.rows.map(row => ({
			paid: row.paid,
			amount: row.amount,
			own: ownShare(row, section, state.sharePercent)
		}))
	);
	const income = sum(incomeRows.map(row => row.amount));
	const spent = sum(expenses.map(row => row.own));
	const anaShared = sum(expenses.map(row => row.amount - row.own));
	const anaOwed = sum(
		incomeRows.filter(row => row.owedByAna).map(row => row.amount)
	);

	return {
		income,
		expenses: spent,
		balance: income - spent,
		pending: sum(expenses.filter(row => !row.paid).map(row => row.own)),
		paidCount: expenses.filter(row => row.paid).length,
		expenseCount: expenses.length,
		anaShared,
		anaTotal: anaShared + anaOwed
	};
}

export function sum(amounts: number[]): number {
	return amounts.reduce((total, amount) => total + amount, 0);
}
