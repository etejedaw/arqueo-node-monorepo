import { inSectionOrder, orderAfterMove, sortedByOrder } from "./section-order";
import {
	sectionFixture,
	summaryFixture,
	summarySectionFixture
} from "./testing/month-fixtures";

const sections = [
	sectionFixture({ id: "home" }),
	sectionFixture({ id: "work", type: "income" }),
	sectionFixture({ id: "pets" }),
	sectionFixture({ id: "extra", type: "income" }),
	sectionFixture({ id: "trips" })
];

describe("orderAfterMove", () => {
	it.each([
		["trips", 0, ["trips", "work", "home", "extra", "pets"]],
		["home", 1, ["pets", "work", "home", "extra", "trips"]],
		["extra", 0, ["home", "extra", "pets", "work", "trips"]]
	])(
		"moves %s to %i of its page and leaves the other page in place",
		(sectionId, toIndex, expected) => {
			expect(orderAfterMove(sections, sectionId, toIndex)).toEqual(
				expected
			);
		}
	);
});

describe("sortedByOrder", () => {
	it("leaves what the order does not know at the end, as it came", () => {
		expect(
			sortedByOrder(sections, ["pets", "gone", "home"]).map(
				({ id }) => id
			)
		).toEqual(["pets", "home", "work", "extra", "trips"]);
	});
});

describe("inSectionOrder", () => {
	const data = {
		sections: [sectionFixture({ id: "a" }), sectionFixture({ id: "b" })],
		summary: summaryFixture({
			sections: [
				summarySectionFixture({ id: "a" }),
				summarySectionFixture({ id: "b" })
			]
		}),
		rows: []
	};

	it("returns the same data without an order", () => {
		expect(inSectionOrder(data, null)).toBe(data);
	});

	it("orders the sections and those of the summary alike", () => {
		const ordered = inSectionOrder(data, ["b", "a"]);

		expect(ordered.sections.map(({ id }) => id)).toEqual(["b", "a"]);
		expect(ordered.summary.sections.map(({ id }) => id)).toEqual([
			"b",
			"a"
		]);
	});
});
