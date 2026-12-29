import { Expose } from "class-transformer";

export class ContactResponse {
	@Expose() readonly id: string;
	@Expose() readonly name: string;
	@Expose() readonly alias: string | null;
	@Expose() readonly email: string | null;
	@Expose() readonly sharedByEmail: boolean;
	@Expose() readonly createdAt: Date;
	@Expose() readonly updatedAt: Date;
	@Expose() readonly deletedAt: Date | null;
}
