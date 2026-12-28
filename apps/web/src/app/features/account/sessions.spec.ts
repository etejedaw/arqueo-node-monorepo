import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { SessionsService } from "./sessions";

const SESSIONS_URL = "/api/v1/users/me/sessions";

describe("SessionsService", () => {
	let service: SessionsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(SessionsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists the sessions", () => {
		service.list().subscribe();

		expect(httpTesting.expectOne(SESSIONS_URL).request.method).toBe("GET");
	});

	it("closes one session", () => {
		service.close("s-1").subscribe();

		expect(
			httpTesting.expectOne(`${SESSIONS_URL}/s-1`).request.method
		).toBe("DELETE");
	});

	it.each(["others", "all"] as const)("closes %s", scope => {
		service.closeMany(scope).subscribe();

		expect(
			httpTesting.expectOne(`${SESSIONS_URL}?scope=${scope}`).request
				.method
		).toBe("DELETE");
	});
});
