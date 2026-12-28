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
		rows: [],
		...extra
	};
}

describe("section form", () => {
	it("starts a new section of the asked type, whole and not counted elsewhere", () => {
		expect(initialSectionModel(data())).toEqual({
			name: "",
			type: "income",
			isShared: false,
			shareValue: "100",
			alreadyCounted: false,
			autoPaid: false,
			recurringByDefault: false,
			repeatExisting: false,
			description: "",
			defaultContactId: "",
			notifyContact: false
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

	it("sends the default contact of a shared expense and clears it with null", () => {
		const section = sectionFixture({ defaultContactId: "c-prici" });
		const model = {
			...initialSectionModel(data({ type: "expense" })),
			name: "Hogar",
			isShared: true,
			defaultContactId: "c-prici"
		};

		expect(createSectionBody(model, null, "connect")).toMatchObject({
			defaultContactId: "c-prici"
		});
		expect(
			createSectionBody({ ...model, isShared: false }, null, "connect")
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

	it("updates only what changed and clears the description with null", () => {
		const section = sectionFixture({ description: "Casa" });
		const model = {
			...initialSectionModel(data({ section })),
			isShared: true,
			shareValue: "50",
			alreadyCounted: true,
			description: ""
		};

		expect(updateSectionBody(model, section)).toEqual({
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
			isShared: true,
			shareValue: "50",
			alreadyCounted: true,
			autoPaid: true,
			defaultContactId: "c-prici"
		};

		expect(createSectionBody(expense, null, "connect")).toEqual({
			name: "Trabajo",
			type: "expense",
			shareValue: 50,
			autoPaid: true,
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
			recurringByDefault: false,
			defaultContactId: "c-prici"
		});
	});

	it("makes the share of an edited income section whole and keeps its contact", () => {
		const section = sectionFixture({
			type: "income",
			shareValue: 50,
			defaultContactId: "c-prici"
		});

		expect(
			updateSectionBody(initialSectionModel(data({ section })), section)
		).toEqual({
			shareValue: 100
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
