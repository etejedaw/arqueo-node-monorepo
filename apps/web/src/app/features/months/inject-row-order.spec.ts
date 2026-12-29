import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Subject } from "rxjs";

import { type MonthRef, type Transaction } from "../../core/models";
import { ToastService } from "../../core/services/toast";
import { injectRowOrder } from "./inject-row-order";
import { rowFixture } from "./testing/month-fixtures";
import { TransactionsService } from "./transactions";

const december: MonthRef = { year: 2026, month: 12 };

function rowsOf(sectionId: string, ...ids: string[]): Transaction[] {
	return ids.map(id => rowFixture({ id, sectionId }));
}

function loadedRows() {
	return [...rowsOf("home", "a", "b", "c"), ...rowsOf("pets", "x", "y")];
}

describe("injectRowOrder", () => {
	function setup() {
		const rows = signal<Transaction[] | undefined>(loadedRows());
		const saved = vi.fn();
		const requests: {
			sectionId: string;
			ids: readonly string[];
			response: Subject<void>;
		}[] = [];
		const toast = { error: vi.fn() };
		TestBed.configureTestingModule({
			providers: [
				{ provide: ToastService, useValue: toast },
				{
					provide: TransactionsService,
					useValue: {
						reorderSection: (
							_month: MonthRef,
							sectionId: string,
							ids: readonly string[]
						) => {
							const response = new Subject<void>();
							requests.push({ sectionId, ids, response });
							return response;
						}
					}
				}
			]
		});
		const rowOrder = TestBed.runInInjectionContext(() =>
			injectRowOrder({ month: signal(december), rows, saved })
		);
		TestBed.tick();
		return { ...rowOrder, rows, saved, requests, toast };
	}

	it("sends the whole order of the section of the row, and only that one", () => {
		const { orders, move, requests } = setup();

		move("home", "c", 0);

		expect(requests).toMatchObject([
			{ sectionId: "home", ids: ["c", "a", "b"] }
		]);
		expect([...orders()]).toEqual([["home", ["c", "a", "b"]]]);
	});

	it("queues the moves of one section without holding another one", () => {
		const { move, requests } = setup();

		move("home", "c", 0);
		move("home", "b", 0);
		move("pets", "y", 0);
		expect(requests.map(({ ids }) => ids)).toEqual([
			["c", "a", "b"],
			["y", "x"]
		]);
		requests[0].response.next();

		expect(requests[2]).toMatchObject({
			sectionId: "home",
			ids: ["b", "c", "a"]
		});
	});

	it("keeps the order still being saved when the month reloads for another section", () => {
		const { orders, move, rows, requests, saved } = setup();

		move("home", "c", 0);
		move("pets", "y", 0);
		requests[1].response.next();
		expect(saved).toHaveBeenCalledOnce();
		rows.set(loadedRows());
		TestBed.tick();

		expect([...orders()]).toEqual([["home", ["c", "a", "b"]]]);
	});

	it("puts back only the section that could not be saved", () => {
		const { orders, move, requests, toast, saved } = setup();

		move("home", "c", 0);
		move("pets", "y", 0);
		requests[0].response.error(new HttpErrorResponse({ status: 500 }));

		expect([...orders()]).toEqual([["pets", ["y", "x"]]]);
		expect(toast.error).toHaveBeenCalledOnce();
		expect(saved).not.toHaveBeenCalled();
	});

	it("ignores a row that is no longer in the section", () => {
		const { move, requests } = setup();

		move("home", "x", 0);

		expect(requests).toEqual([]);
	});
});
