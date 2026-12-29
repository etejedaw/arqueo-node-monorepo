import { Expose } from "class-transformer";

export class DebtMonthResponse {
	@Expose() readonly year: number;
	@Expose() readonly month: number;
	@Expose() readonly total: number;
}
