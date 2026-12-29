import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { DebtsService } from "./debts";

describe("DebtsService", () => {
	let service: DebtsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(DebtsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("knows if there is someone to show until it forgets them", () => {
		expect(service.hasCreditors()).toBe(false);

		service.loadCreditors().subscribe();
		httpTesting
			.expectOne("/api/v1/debts")
			.flush([{ id: "d-1", name: "Esteban" }]);
		expect(service.hasCreditors()).toBe(true);
		expect(service.hasManyCreditors()).toBe(false);

		service.forgetCreditors();
		expect(service.hasCreditors()).toBe(false);
	});

	it("reads the months of a person and one of them", () => {
		service.getMonths("d-1").subscribe();
		httpTesting.expectOne("/api/v1/debts/d-1");

		service.get("d-1", { year: 2026, month: 12 }).subscribe();
		httpTesting.expectOne("/api/v1/debts/d-1/2026/12");
	});
});
