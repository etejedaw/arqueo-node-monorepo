import { provideAppLocale } from "../../../../core/locale/app-locale";
import { expenseOutcome } from "./expense-outcome";
import { type ExpenseParts } from "./row-editor.model";

const halfOfRent: ExpenseParts = {
	amount: 973750,
	myShare: 486875,
	ownerId: "",
	ownerName: null,
	restContactId: "",
	restContactName: null
};
const restOfPrici = { restContactId: "c-prici", restContactName: "Prici" };

describe("expenseOutcome", () => {
	beforeAll(() => {
		provideAppLocale();
	});

	it.each([
		[
			"a contact owes the rest",
			restOfPrici,
			"Tú pagas $486.875 y Prici te debe $486.875."
		],
		[
			"it was paid for someone else",
			{ ...restOfPrici, myShare: 0 },
			"Tú pagas $0 y Prici te debe $973.750."
		],
		[
			"the rest is of nobody",
			{},
			"Tú pagas $486.875. Los otros $486.875 no quedan en la cuenta de nadie."
		],
		[
			"there is no rest",
			{ ...restOfPrici, myShare: 973750 },
			"Tú pagas $973.750."
		],
		[
			"the same contact owes my part and the rest",
			{ ...restOfPrici, ownerId: "c-prici", ownerName: "Prici" },
			"Prici te debe $973.750."
		],
		[
			"another contact owes my part",
			{ ...restOfPrici, ownerId: "c-juan", ownerName: "Juan" },
			"Juan te debe $486.875 y Prici te debe $486.875."
		],
		[
			"the amount is a refund",
			{ ...restOfPrici, amount: -1000, myShare: -400 },
			"Tú recibes $400 y le debes $600 a Prici."
		],
		[
			"the name of the contact is not loaded",
			{ ...restOfPrici, restContactName: null },
			"Tú pagas $486.875 y el contacto te debe $486.875."
		]
	])("says who pays what when %s", (_case, parts, expected) => {
		expect(expenseOutcome({ ...halfOfRent, ...parts })).toBe(expected);
	});
});
