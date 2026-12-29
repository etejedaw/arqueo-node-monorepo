import type { Creditor } from "./creditor.interface";
import type { DebtMonth } from "./debt-month.interface";

export interface CreditorMonths extends Creditor {
	months: DebtMonth[];
}
