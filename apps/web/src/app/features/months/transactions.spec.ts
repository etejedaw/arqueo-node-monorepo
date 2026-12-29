import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import {
	type PropagatedTransaction,
	type Transaction
} from "../../core/models";
import { TransactionsService } from "./transactions";

const december = { year: 2026, month: 12 };

const rent: Transaction = {
	id: "t-rent",
	sectionId: "s-home",
	description: "Arriendo",
	amount: 650000,
	shareType: null,
	shareValue: null,
	myShare: 325000,
	paid: false,
	paidAt: null,
	sortOrder: 0,
	date: null,
	notes: null,
	series: { id: "series-1", kind: "recurring", endedAt: null },
	installment: null,
	contactId: null,
	splitContactId: null,
	debtor: null,
	items: []
};

describe("TransactionsService", () => {
	let service: TransactionsService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(TransactionsService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists the rows of a month", () => {
		let rows: Transaction[] | undefined;
		service.list(december).subscribe(value => (rows = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions"
		);
		expect(request.request.method).toBe("GET");
		request.flush([rent]);

		expect(rows).toEqual([rent]);
	});

	it("creates a row only for this month by default", () => {
		let created: PropagatedTransaction | undefined;
		service
			.create(december, {
				sectionId: "s-home",
				description: "Arriendo",
				amount: 650000,
				recurring: true
			})
			.subscribe(value => (created = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions?scope=this"
		);
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toEqual({
			sectionId: "s-home",
			description: "Arriendo",
			amount: 650000,
			recurring: true
		});
		request.flush({ ...rent, propagation: null });

		expect(created?.propagation).toBeNull();
	});

	it("updates a row of a series for this and the following months and returns the propagation", () => {
		let updated: PropagatedTransaction | undefined;
		service
			.update(december, "t-rent", { amount: 700000 }, "following")
			.subscribe(value => (updated = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=following"
		);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({ amount: 700000 });
		request.flush({
			...rent,
			amount: 700000,
			propagation: {
				applied: [{ year: 2027, month: 1 }],
				skipped: [{ year: 2027, month: 2 }],
				closed: []
			}
		});

		expect(updated?.propagation?.skipped).toEqual([
			{ year: 2027, month: 2 }
		]);
	});

	it("marks a whole section as paid and completes without a value", () => {
		let emitted: unknown = "nothing";
		service
			.markSectionPaid(december, "s-home")
			.subscribe(value => (emitted = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home/transactions"
		);
		expect(request.request.method).toBe("PATCH");
		expect(request.request.body).toEqual({ paid: true });
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(emitted).toBeUndefined();
	});

	it("saves the order of a section and completes without a value", () => {
		let emitted: unknown = "nothing";
		service
			.reorderSection(december, "s-home", ["t-water", "t-rent"])
			.subscribe(value => (emitted = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/sections/s-home/transactions/order"
		);
		expect(request.request.method).toBe("PUT");
		expect(request.request.body).toEqual({
			transactionIds: ["t-water", "t-rent"]
		});
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(emitted).toBeUndefined();
	});

	it("deletes a row with its scope and answers the months it reached", () => {
		let emitted: unknown = "nothing";
		service
			.remove(december, "t-rent", "following")
			.subscribe(value => (emitted = value));

		const request = httpTesting.expectOne(
			"/api/v1/periods/2026/12/transactions/t-rent?scope=following"
		);
		expect(request.request.method).toBe("DELETE");
		const propagation = {
			applied: [{ year: 2027, month: 1 }],
			skipped: [],
			closed: [{ year: 2027, month: 2 }]
		};
		request.flush({ propagation });

		expect(emitted).toEqual(propagation);
	});
});
