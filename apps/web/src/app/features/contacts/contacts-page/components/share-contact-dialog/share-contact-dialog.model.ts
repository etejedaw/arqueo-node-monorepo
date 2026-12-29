import { type Contact } from "../../../../../core/models";

export interface ShareContactData {
	contact: Contact;
}

export interface ShareContactResult {
	changed: boolean;
}
