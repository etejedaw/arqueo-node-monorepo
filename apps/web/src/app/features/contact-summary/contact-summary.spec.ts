import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { ContactSummaryService } from "./contact-summary";
import {
	paidHistoryFixture,
	PRICI_ID,
	summaryFixture,
	versionFixture
} from "./testing/contact-summary-fixtures";

const december = { year: 2026, month: 12 };

describe("ContactSummaryService", () => {
	let httpTesting: HttpTestingController;
	let service: ContactSummaryService;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		httpTesting = TestBed.inject(HttpTestingController);
		service = TestBed.inject(ContactSummaryService);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists the totals of the contacts of a month", () => {
		const { contact, total, payment } = summaryFixture();
		const received = vi.fn();
		service.list(december).subscribe(received);

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/contact-summaries"
		);
		expect(request.request.method).toBe("GET");
		request.flush([{ contact, total, payment }]);

		expect(received).toHaveBeenCalledExactlyOnceWith([
			{ contact, total, payment }
		]);
	});

	it("reads the summary of a contact as it comes", () => {
		const received = vi.fn();
		service.get(december, PRICI_ID).subscribe(received);

		const request = httpTesting.expectOne(
			`/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary`
		);
		expect(request.request.method).toBe("GET");
		request.flush(summaryFixture());

		expect(received).toHaveBeenCalledExactlyOnceWith(summaryFixture());
	});

	it("asks the API to email the summary with its copies", () => {
		service
			.sendByEmail(december, PRICI_ID, ["ana@example.com"])
			.subscribe();

		const request = httpTesting.expectOne(
			`/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary/email`
		);
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toEqual({ cc: ["ana@example.com"] });
		request.flush(null, { status: 204, statusText: "No Content" });
	});

	const summaryUrl = `/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary`;

	it("reads the history and a saved version", () => {
		const received = vi.fn();
		service.history(december, PRICI_ID).subscribe(received);
		service.version(december, PRICI_ID, 1).subscribe(received);

		httpTesting
			.expectOne({ method: "GET", url: `${summaryUrl}/history` })
			.flush(paidHistoryFixture());
		httpTesting
			.expectOne({ method: "GET", url: `${summaryUrl}/versions/1` })
			.flush(versionFixture());

		expect(received.mock.calls).toEqual([
			[paidHistoryFixture()],
			[versionFixture()]
		]);
	});

	it("saves and pays the revision it is given, and undoes a payment by id", () => {
		service.saveVersion(december, PRICI_ID, "rev-1").subscribe();
		service.markAsPaid(december, PRICI_ID, "rev-2").subscribe();
		service.undoPayment(december, PRICI_ID, "p-1").subscribe();

		const saved = httpTesting.expectOne({
			method: "POST",
			url: `${summaryUrl}/versions`
		});
		const paid = httpTesting.expectOne({
			method: "POST",
			url: `${summaryUrl}/payments`
		});
		httpTesting.expectOne({
			method: "DELETE",
			url: `${summaryUrl}/payments/p-1`
		});
		expect(saved.request.body).toEqual({ revision: "rev-1" });
		expect(paid.request.body).toEqual({ revision: "rev-2" });
	});
});
