import { Expose } from "class-transformer";

export class ConnectionDecisionResponse {
	@Expose() readonly redirectTo: string;
}
