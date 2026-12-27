import { TestBed } from "@angular/core/testing";

import { THEME_STORAGE_KEY, ThemeService } from "./theme";

describe("ThemeService", () => {
	let themeColor: HTMLMetaElement;

	function createService() {
		return TestBed.inject(ThemeService);
	}

	function appliedTheme() {
		return document.documentElement.dataset["theme"];
	}

	beforeEach(() => {
		localStorage.clear();
		delete document.documentElement.dataset["theme"];
		themeColor = document.createElement("meta");
		themeColor.name = "theme-color";
		themeColor.content = "#000000";
		document.head.append(themeColor);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		themeColor.remove();
		localStorage.clear();
		delete document.documentElement.dataset["theme"];
	});

	it("starts in day mode when there is no stored preference", () => {
		const service = createService();

		expect(service.theme()).toBe("arqueo-dia");
		expect(appliedTheme()).toBe("arqueo-dia");
		expect(themeColor.content).toBe("#F6F4EF");
	});

	it("starts in the stored mode", () => {
		localStorage.setItem(THEME_STORAGE_KEY, "arqueo-noche");

		const service = createService();

		expect(service.theme()).toBe("arqueo-noche");
		expect(appliedTheme()).toBe("arqueo-noche");
		expect(themeColor.content).toBe("#141413");
	});

	it("ignores a stored value that is not a theme", () => {
		localStorage.setItem(THEME_STORAGE_KEY, "arqueo-dark");

		expect(createService().theme()).toBe("arqueo-dia");
	});

	it("switches to night and back, applying and storing each choice", () => {
		const service = createService();

		service.toggle();

		expect(service.theme()).toBe("arqueo-noche");
		expect(appliedTheme()).toBe("arqueo-noche");
		expect(themeColor.content).toBe("#141413");
		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("arqueo-noche");

		service.toggle();

		expect(service.theme()).toBe("arqueo-dia");
		expect(appliedTheme()).toBe("arqueo-dia");
		expect(themeColor.content).toBe("#F6F4EF");
		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("arqueo-dia");
	});

	it("still works when the storage is not available", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new DOMException("Blocked", "SecurityError");
		});
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("Blocked", "SecurityError");
		});
		const service = createService();

		expect(service.theme()).toBe("arqueo-dia");

		service.toggle();

		expect(service.theme()).toBe("arqueo-noche");
		expect(appliedTheme()).toBe("arqueo-noche");
	});

	it("still works without a theme-color meta tag", () => {
		themeColor.remove();
		const service = createService();

		service.toggle();

		expect(appliedTheme()).toBe("arqueo-noche");
	});
});
