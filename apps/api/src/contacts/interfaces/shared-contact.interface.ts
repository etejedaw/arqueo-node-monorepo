import type { Contact } from "../entities/contact.entity";

export interface SharedContact extends Contact {
	ownerUser: { id: string; name: string };
}
