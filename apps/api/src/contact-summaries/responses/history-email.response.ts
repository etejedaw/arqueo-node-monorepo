import { Expose } from "class-transformer";

export class HistoryEmailResponse {
	@Expose() readonly id: string;
	@Expose() readonly sentAt: Date;
	@Expose() readonly to: string;
	@Expose() readonly cc: string[];
	@Expose() readonly versionNumber: number | null;
}
