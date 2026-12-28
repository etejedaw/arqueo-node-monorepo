import { type Contact } from "../../../../../core/models";

export interface DeleteContactData {
	contact: Contact;
}

export interface DeleteContactResult {
	changed: boolean;
}
