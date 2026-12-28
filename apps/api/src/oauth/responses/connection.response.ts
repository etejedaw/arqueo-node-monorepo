import { Expose } from "class-transformer";

export class ConnectionResponse {
	@Expose() readonly id: string;
	@Expose() readonly clientName: string;
	@Expose() readonly clientHost: string | null;
	@Expose() readonly scopes: string[];
	@Expose() readonly createdAt: Date;
	@Expose() readonly expiresAt: Date;
}
