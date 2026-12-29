import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { ContactLinksService } from "./contact-links";

describe("ContactLinksService", () => {
	let service: ContactLinksService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(ContactLinksService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists, sets and removes the links", () => {
		service.list().subscribe();
		expect(
			httpTesting.expectOne("/api/v1/contact-links").request.method
		).toBe("GET");

		service.link({ contactId: "c-1", userId: "u-1" }).subscribe();
		const link = httpTesting.expectOne("/api/v1/contact-links/c-1");
		expect(link.request.method).toBe("PUT");
		expect(link.request.body).toEqual({ userId: "u-1" });

		service.unlink("c-1").subscribe();
		expect(
			httpTesting.expectOne("/api/v1/contact-links/c-1").request.method
		).toBe("DELETE");
	});
});
