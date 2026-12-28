import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { type AvailableUpdate } from "../models";
import { DISMISSED_VERSION_STORAGE_KEY, UpdatesService } from "./updates";

describe("UpdatesService", () => {
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it("asks the API which version is available", () => {
		const update: AvailableUpdate = {
			installedVersion: "1.1.0",
			availableVersion: "1.2.0"
		};
		const onUpdate = vi.fn();

		TestBed.inject(UpdatesService).find().subscribe(onUpdate);
		httpTesting.expectOne("/api/v1/releases/update").flush(update);

		expect(onUpdate).toHaveBeenCalledWith(update);
	});

	it("remembers the dismissed version", () => {
		const service = TestBed.inject(UpdatesService);
		expect(service.dismissedVersion()).toBeNull();

		service.dismiss("1.2.0");

		expect(service.dismissedVersion()).toBe("1.2.0");
		expect(localStorage.getItem(DISMISSED_VERSION_STORAGE_KEY)).toBe(
			"1.2.0"
		);
	});

	it("starts with the version dismissed in an earlier visit", () => {
		localStorage.setItem(DISMISSED_VERSION_STORAGE_KEY, "1.2.0");

		expect(TestBed.inject(UpdatesService).dismissedVersion()).toBe("1.2.0");
	});

	it("still dismisses when the browser blocks the storage", () => {
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("Blocked");
		});
		const service = TestBed.inject(UpdatesService);

		service.dismiss("1.2.0");

		expect(service.dismissedVersion()).toBe("1.2.0");
	});
});
