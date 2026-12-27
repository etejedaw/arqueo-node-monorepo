import { sectionFixture } from "../../testing/month-fixtures";
import { type SectionEditorData } from "./section-editor.model";
import {
	createSectionBody,
	initialSectionModel,
	matchingCode,
	updateSectionBody
} from "./section-form";

const home = sectionFixture({ sortOrder: 4 });

function data(extra: Partial<SectionEditorData> = {}): SectionEditorData {
	return {
		month: { year: 2026, month: 12 },
		section: null,
		type: "income",
		sections: [home],
		...extra
	};
}

describe("section form", () => {
	it("starts a new section of the asked type, whole and not counted elsewhere", () => {
		expect(initialSectionModel(data())).toEqual({
			name: "",
			type: "income",
			shareType: "percent",
			shareValue: "100",
			alreadyCounted: false,
			recurringByDefault: false,
			description: "",
			defaultContactId: ""
		});
	});

	it("finds a code of earlier months by its name, ignoring case and accents", () => {
		const codes = [
			{ code: "creditos", name: "Créditos" },
			{ code: "hogar", name: "Casa" }
		];

		expect(matchingCode("  créditos ", codes, [])).toEqual(codes[0]);
		expect(matchingCode("hogar", codes, [])).toEqual(codes[1]);
		expect(matchingCode("Banco", codes, [])).toBeNull();
		expect(matchingCode("", codes, [])).toBeNull();
	});

	it("does not offer a code that this month already has", () => {
		expect(
			matchingCode("Hogar", [{ code: "hogar", name: "Hogar" }], [home])
		).toBeNull();
	});

	it("connects with the earlier section by its code or creates it apart", () => {
		const model = {
			...initialSectionModel(data()),
			name: "Casa",
			description: " Gastos fijos "
		};
		const match = { code: "hogar", name: "Casa" };

		expect(createSectionBody(model, match, "connect")).toEqual({
			name: "Casa",
			type: "income",
			countsInTotal: true,
			recurringByDefault: false,
			description: "Gastos fijos",
			code: "hogar"
		});
		expect(createSectionBody(model, match, "separate")).toMatchObject({
			connect: false
		});
		expect(createSectionBody(model, null, "connect")).not.toHaveProperty(
			"code"
		);
	});

	it("sends the default contact only for expenses and clears it with null", () => {
		const section = sectionFixture({ defaultContactId: "c-prici" });
		const model = {
			...initialSectionModel(data({ type: "expense" })),
			name: "Hogar",
			defaultContactId: "c-prici"
		};

		expect(createSectionBody(model, null, "connect")).toMatchObject({
			defaultContactId: "c-prici"
		});
		expect(
			createSectionBody({ ...model, type: "income" }, null, "connect")
		).not.toHaveProperty("defaultContactId");
		expect(
			updateSectionBody(
				{
					...initialSectionModel(data({ section })),
					defaultContactId: ""
				},
				section
			)
		).toEqual({ defaultContactId: null });
	});

	it("updates only what changed, sends the share whole and clears the description with null", () => {
		const section = sectionFixture({ description: "Casa" });
		const model = {
			...initialSectionModel(data({ section })),
			shareValue: "50",
			alreadyCounted: true,
			description: ""
		};

		expect(updateSectionBody(model, section)).toEqual({
			shareType: "percent",
			shareValue: 50,
			countsInTotal: false,
			description: null
		});
		expect(
			updateSectionBody(initialSectionModel(data({ section })), section)
		).toEqual({});
	});

	it("creates an income section without what only applies to expenses", () => {
		const expense = {
			...initialSectionModel(data({ type: "expense" })),
			name: "Trabajo",
			shareType: "fixed" as const,
			shareValue: "50000",
			alreadyCounted: true,
			defaultContactId: "c-prici"
		};

		expect(createSectionBody(expense, null, "connect")).toEqual({
			name: "Trabajo",
			type: "expense",
			shareType: "fixed",
			shareValue: 50000,
			countsInTotal: false,
			recurringByDefault: false,
			defaultContactId: "c-prici"
		});
		expect(
			createSectionBody({ ...expense, type: "income" }, null, "connect")
		).toEqual({
			name: "Trabajo",
			type: "income",
			countsInTotal: true,
			recurringByDefault: false
		});
	});

	it("makes the share of an edited income section whole and removes its contact", () => {
		const section = sectionFixture({
			type: "income",
			shareType: "fixed",
			shareValue: 100,
			defaultContactId: "c-prici"
		});

		expect(
			updateSectionBody(initialSectionModel(data({ section })), section)
		).toEqual({
			shareType: "percent",
			shareValue: 100,
			defaultContactId: null
		});
	});

	it("keeps an income section out of the total until it is changed", () => {
		const section = sectionFixture({
			type: "income",
			countsInTotal: false
		});
		const model = initialSectionModel(data({ section }));

		expect(model.alreadyCounted).toBe(true);
		expect(updateSectionBody(model, section)).toEqual({});
		expect(
			updateSectionBody({ ...model, alreadyCounted: false }, section)
		).toEqual({ countsInTotal: true });
	});
});
