import type { Contact } from "../entities/contact.entity";

export interface LinkedContact extends Contact {
	ownerUser: { id: string; name: string };
}
