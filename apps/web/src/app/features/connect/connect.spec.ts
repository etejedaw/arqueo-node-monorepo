import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { ConnectService } from "./connect";

const REQUEST_URL = "/api/v1/oauth/interactions/abc";

describe("ConnectService", () => {
	let service: ConnectService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(ConnectService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("reads the connection request", () => {
		service.find("abc").subscribe();

		expect(
			httpTesting.expectOne(`${REQUEST_URL}/details`).request.method
		).toBe("GET");
	});

	it.each(["approve", "deny"] as const)(
		"posts the decision to %s",
		action => {
			service[action]("abc").subscribe();

			expect(
				httpTesting.expectOne(`${REQUEST_URL}/${action}`).request.method
			).toBe("POST");
		}
	);
});
