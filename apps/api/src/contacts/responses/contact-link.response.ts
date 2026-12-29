import { Expose } from "class-transformer";

export class ContactLinkResponse {
	@Expose() readonly contactId: string;
	@Expose() readonly userId: string;
}
