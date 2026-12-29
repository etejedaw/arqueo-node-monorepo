import { Expose } from "class-transformer";

export class DebtLineItemResponse {
	@Expose() readonly description: string;
	@Expose() readonly date: string;
	@Expose() readonly amount: number;
}
