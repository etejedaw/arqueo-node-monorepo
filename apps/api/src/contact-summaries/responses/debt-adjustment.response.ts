import { Expose } from "class-transformer";

export class DebtAdjustmentResponse {
	@Expose() readonly description: string;
	@Expose() readonly amount: number;
}
