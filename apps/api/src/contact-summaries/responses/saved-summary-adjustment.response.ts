import { Expose } from "class-transformer";

export class SavedSummaryAdjustmentResponse {
	@Expose() readonly id: string;
	@Expose() readonly description: string;
	@Expose() readonly amount: number;
}
