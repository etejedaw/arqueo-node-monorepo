import { TestBed } from "@angular/core/testing";

import {
	COLLAPSED_SECTIONS_STORAGE_KEY,
	CollapsedSectionsService
} from "./collapsed-sections";
import { type SectionRef } from "./collapsed-sections.model";

const home: SectionRef = { type: "expense", code: "hogar" };
const homeIncome: SectionRef = { type: "income", code: "hogar" };
const pets: SectionRef = { type: "expense", code: "mascotas" };

describe("CollapsedSectionsService", () => {
	function createService() {
		return TestBed.inject(CollapsedSectionsService);
	}

	function reloadApp() {
		TestBed.resetTestingModule();
		return createService();
	}

	beforeEach(() => localStorage.clear());

	afterEach(() => {
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it("starts with every section expanded", () => {
		expect(createService().isCollapsed(home)).toBe(false);
	});

	it("remembers a collapsed section after a reload, and that it was expanded again", () => {
		createService().toggle(home);

		const reloaded = reloadApp();
		expect(reloaded.isCollapsed(home)).toBe(true);
		reloaded.toggle(home);

		expect(reloadApp().isCollapsed(home)).toBe(false);
	});

	it("tells apart an income and an expense section with the same code", () => {
		const service = createService();

		service.toggle(home);

		expect(service.isCollapsed(home)).toBe(true);
		expect(service.isCollapsed(homeIncome)).toBe(false);
	});

	it("collapses and expands several at once without touching the others", () => {
		const service = createService();
		service.toggle(pets);

		service.collapse([home, homeIncome]);
		expect(service.isCollapsed(home)).toBe(true);
		expect(service.isCollapsed(homeIncome)).toBe(true);
		service.expand([home, homeIncome]);

		expect(service.isCollapsed(home)).toBe(false);
		expect(service.isCollapsed(homeIncome)).toBe(false);
		expect(service.isCollapsed(pets)).toBe(true);
	});

	it.each(["not json", "null", "{}", "42", '[1, null, {"code":"hogar"}]'])(
		"starts expanded and keeps working when the stored value is %s",
		stored => {
			localStorage.setItem(COLLAPSED_SECTIONS_STORAGE_KEY, stored);
			const service = createService();

			expect(service.isCollapsed(home)).toBe(false);
			service.toggle(home);

			expect(service.isCollapsed(home)).toBe(true);
		}
	);

	it("keeps working in memory when the storage is blocked", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new Error("blocked");
		});
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("blocked");
		});
		const service = createService();

		expect(service.isCollapsed(home)).toBe(false);
		service.toggle(home);

		expect(service.isCollapsed(home)).toBe(true);
	});
});
