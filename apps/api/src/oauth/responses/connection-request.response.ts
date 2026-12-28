import { Expose } from "class-transformer";

export class ConnectionRequestResponse {
	@Expose() readonly clientName: string;
	@Expose() readonly clientHost: string | null;
	@Expose() readonly redirectHost: string;
	@Expose() readonly scopes: string[];
}
