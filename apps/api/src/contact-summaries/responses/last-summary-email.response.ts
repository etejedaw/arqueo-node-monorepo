import { Expose } from "class-transformer";

export class LastSummaryEmailResponse {
	@Expose() readonly sentAt: Date;
	@Expose() readonly to: string;
	@Expose() readonly cc: string[];
	@Expose() readonly hasChanged: boolean;
}
