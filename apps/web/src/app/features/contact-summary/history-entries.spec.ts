import { historyEntries } from "./history-entries";
import {
	historyFixture,
	paidHistoryFixture
} from "./testing/contact-summary-fixtures";

describe("historyEntries", () => {
	it("merges everything from the newest to the oldest", () => {
		expect(
			historyEntries(paidHistoryFixture()).map(({ id }) => id)
		).toEqual(["version-2", "payment-p-1", "email-e-1", "email-e-0"]);
	});

	it("marks the emails whose version was paid", () => {
		expect(
			historyEntries(paidHistoryFixture())
				.filter(({ kind }) => kind === "email")
				.map(({ isVersionPaid }) => isVersionPaid)
		).toEqual([true, false]);
	});

	it("has nothing to show without history", () => {
		expect(historyEntries(historyFixture())).toEqual([]);
	});
});
