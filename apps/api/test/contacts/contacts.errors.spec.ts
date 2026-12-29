import { ArgumentsHost } from "@nestjs/common";

import { DomainError } from "../../src/common/errors/domain.error";
import {
	AccountAlreadyLinkedError,
	ContactAlreadyLinkedError,
	ContactEmailAlreadyInUseError,
	ContactInUseError,
	ContactNotFoundError,
	ContactsErrorsFilter,
	ContactStillActiveError,
	LinkedAccountNotFoundError,
	OwnAccountLinkError
} from "../../src/contacts/contacts.errors";

const CONTACT_ID = "0f1e2d3c-4b5a-4968-8776-655443322110";

describe("contacts errors", () => {
	it.each<[DomainError, number, string, string]>([
		[
			new ContactNotFoundError(CONTACT_ID),
			404,
			"CONTACT_NOT_FOUND",
			"The contact does not exist"
		],
		[
			new ContactEmailAlreadyInUseError("prici@arqueo.test"),
			409,
			"CONTACT_EMAIL_ALREADY_IN_USE",
			"Another contact already has that email"
		],
		[
			new ContactStillActiveError(CONTACT_ID),
			409,
			"CONTACT_STILL_ACTIVE",
			"The contact must be deactivated before deleting it"
		],
		[
			new ContactInUseError(CONTACT_ID),
			409,
			"CONTACT_IN_USE",
			"The contact is still used in some month"
		],
		[
			new LinkedAccountNotFoundError(CONTACT_ID),
			404,
			"USER_NOT_FOUND",
			"The user does not exist"
		],
		[
			new OwnAccountLinkError(),
			409,
			"CONTACT_LINK_TO_OWN_ACCOUNT",
			"A contact cannot be linked to the account of its owner"
		],
		[
			new ContactAlreadyLinkedError(CONTACT_ID),
			409,
			"CONTACT_ALREADY_LINKED",
			"The contact is already linked to another account"
		],
		[
			new AccountAlreadyLinkedError(CONTACT_ID),
			409,
			"ACCOUNT_ALREADY_LINKED",
			"Another contact is already linked to that account"
		]
	])("answers %p with status %p", (error, statusCode, code, message) => {
		const json = jest.fn();
		const status = jest.fn(() => ({ json }));
		const host = {
			switchToHttp: () => ({ getResponse: () => ({ status }) })
		} as unknown as ArgumentsHost;

		new ContactsErrorsFilter().catch(error, host);

		expect(status).toHaveBeenCalledWith(statusCode);
		expect(json).toHaveBeenCalledWith({ statusCode, code, message });
	});
});
