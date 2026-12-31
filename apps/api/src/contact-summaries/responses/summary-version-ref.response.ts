import { Expose } from "class-transformer";

export class SummaryVersionRefResponse {
	@Expose() readonly number: number;
	@Expose() readonly total: number;
	@Expose() readonly revision: string;
}
