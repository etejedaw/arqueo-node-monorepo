import { Expose, Type } from "class-transformer";

import { ContactResponse } from "../../contacts/responses/contact.response";

export class ContactsResultResponse {
	@Expose()
	@Type(() => ContactResponse)
	readonly contacts: ContactResponse[];
}
