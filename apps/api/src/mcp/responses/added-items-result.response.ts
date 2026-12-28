import { Expose } from "class-transformer";

export class AddedItemsResultResponse {
	@Expose() readonly transactionId: string;
	@Expose() readonly amount: number;
	@Expose() readonly myShare: number;
	@Expose() readonly itemCount: number;
	@Expose() readonly itemIds: string[];
}
