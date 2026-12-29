import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { SecurityEventsService } from "./security-events";

const page = { events: [], nextCursor: null };

describe("SecurityEventsService", () => {
	let service: SecurityEventsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(SecurityEventsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("sends only the filters that are set", () => {
		service.listOwn({ type: "", from: "", to: "" }).subscribe();
		httpTesting.expectOne("/api/v1/users/me/security-events").flush(page);

		service
			.listAll(
				{ type: "login_failed", from: "2026-12-01", to: "" },
				"u-1",
				"e-9"
			)
			.subscribe();
		httpTesting
			.expectOne(
				"/api/v1/admin/security-events?type=login_failed&from=2026-12-01&userId=u-1&cursor=e-9"
			)
			.flush(page);
	});
});
