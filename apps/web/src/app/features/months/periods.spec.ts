import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { type Period } from "../../core/models";
import { PeriodsService } from "./periods";

const december: Period = { id: "p-12", year: 2026, month: 12, closedAt: null };

describe("PeriodsService", () => {
	let service: PeriodsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(PeriodsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists the months of the user", () => {
		let periods: Period[] | undefined;
		service.list().subscribe(value => (periods = value));

		const request = httpTesting.expectOne("/api/v1/periods");
		expect(request.request.method).toBe("GET");
		request.flush([december]);

		expect(periods).toEqual([december]);
	});

	it("creates a month with only its year and number", () => {
		let created: Period | undefined;
		service
			.create({ year: 2026, month: 12 })
			.subscribe(value => (created = value));

		const request = httpTesting.expectOne("/api/v1/periods");
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toEqual({ year: 2026, month: 12 });
		request.flush(december);

		expect(created).toEqual(december);
	});

	it("deletes a month by its year and number", () => {
		const deleted = vi.fn();
		service.remove({ year: 2026, month: 12 }).subscribe(deleted);

		const request = httpTesting.expectOne("/api/v1/periods/2026/12");
		expect(request.request.method).toBe("DELETE");
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(deleted).toHaveBeenCalledOnce();
	});

	it.each(["close", "reopen"] as const)("asks to %s a month", action => {
		const saved = vi.fn();
		service[action]({ year: 2026, month: 12 }).subscribe(saved);

		const request = httpTesting.expectOne(
			`/api/v1/periods/2026/12/${action}`
		);
		expect(request.request.method).toBe("PATCH");
		request.flush(december);

		expect(saved).toHaveBeenCalledExactlyOnceWith(december);
	});
});
