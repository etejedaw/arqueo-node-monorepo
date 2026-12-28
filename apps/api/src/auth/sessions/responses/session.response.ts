import { Expose } from "class-transformer";

export class SessionResponse {
	@Expose() readonly id: string;
	@Expose() readonly userAgent: string | null;
	@Expose() readonly createdAt: Date;
	@Expose() readonly lastUsedAt: Date;
	@Expose() readonly isCurrent: boolean;
}
