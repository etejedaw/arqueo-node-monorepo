import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { ConnectionsService } from "./connections";

const CONNECTIONS_URL = "/api/v1/oauth/connections";

describe("ConnectionsService", () => {
	let service: ConnectionsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(ConnectionsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists the connected apps", () => {
		service.list().subscribe();

		expect(httpTesting.expectOne(CONNECTIONS_URL).request.method).toBe(
			"GET"
		);
	});

	it("disconnects one app", () => {
		service.disconnect("abc").subscribe();

		expect(
			httpTesting.expectOne(`${CONNECTIONS_URL}/abc`).request.method
		).toBe("DELETE");
	});
});
