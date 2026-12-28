import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Subject } from "rxjs";

import { type MonthRef, type Transaction } from "../../core/models";
import { ToastService } from "../../core/services/toast";
import { injectPaidToggle } from "./inject-paid-toggle";
import { rowFixture } from "./testing/month-fixtures";
import { TransactionsService } from "./transactions";

const december: MonthRef = { year: 2026, month: 12 };
const rent = rowFixture({ id: "t-rent", paid: true });
const internet = rowFixture({ id: "t-internet" });
const groceries = rowFixture({ id: "t-groceries" });
const home = [rent, internet, groceries];

describe("injectPaidToggle", () => {
	function setup() {
		const rows = signal<readonly Transaction[] | undefined>(home);
		const saved = vi.fn();
		const toast = { error: vi.fn() };
		const sectionResponse = new Subject<void>();
		const rowResponse = new Subject<void>();
		const service = {
			update: vi.fn(() => rowResponse),
			markSectionPaid: vi.fn(() => sectionResponse)
		};
		TestBed.configureTestingModule({
			providers: [
				{ provide: ToastService, useValue: toast },
				{ provide: TransactionsService, useValue: service }
			]
		});
		const paid = TestBed.runInInjectionContext(() =>
			injectPaidToggle({ month: signal(december), rows, saved })
		);
		TestBed.tick();
		return {
			paid,
			rows,
			saved,
			toast,
			service,
			rowResponse,
			sectionResponse
		};
	}

	it("shows the whole section as paid at once and reloads when it is saved", () => {
		const { paid, saved, service, sectionResponse } = setup();

		paid.markSectionPaid("s-home", home);

		expect(home.map(paid.isPaid)).toEqual([true, true, true]);
		expect(service.markSectionPaid).toHaveBeenCalledExactlyOnceWith(
			december,
			"s-home"
		);
		expect(saved).not.toHaveBeenCalled();
		sectionResponse.next();

		expect(saved).toHaveBeenCalledOnce();
		expect(home.map(paid.isPaid)).toEqual([true, true, true]);
		expect(home.some(paid.isSaving)).toBe(false);
	});

	it("launches it once and keeps its entries locked until it ends", () => {
		const { paid, service } = setup();

		paid.markSectionPaid("s-home", home);
		paid.markSectionPaid("s-home", home);
		paid.toggle(rent, false);
		paid.toggle(internet, false);

		expect(service.markSectionPaid).toHaveBeenCalledOnce();
		expect(service.update).not.toHaveBeenCalled();
	});

	it("waits for an entry of the section that is being saved", () => {
		const { paid, service, rowResponse } = setup();

		paid.toggle(rent, false);
		paid.markSectionPaid("s-home", home);
		expect(service.markSectionPaid).not.toHaveBeenCalled();
		rowResponse.next();
		paid.markSectionPaid("s-home", home);

		expect(service.markSectionPaid).toHaveBeenCalledOnce();
	});

	it("keeps the entries as paid when the month reloads before the answer", () => {
		const { paid, rows } = setup();

		paid.markSectionPaid("s-home", home);
		rows.set([...home]);
		TestBed.tick();

		expect(home.map(paid.isPaid)).toEqual([true, true, true]);
	});

	it("puts back only the entries that were unpaid when it fails", () => {
		const { paid, saved, toast, sectionResponse } = setup();

		paid.markSectionPaid("s-home", home);
		sectionResponse.error(new HttpErrorResponse({ status: 500 }));

		expect(home.map(paid.isPaid)).toEqual([true, false, false]);
		expect(home.some(paid.isSaving)).toBe(false);
		expect(toast.error).toHaveBeenCalledExactlyOnceWith(
			"No se pudieron marcar los asientos. Inténtalo de nuevo."
		);
		expect(saved).not.toHaveBeenCalled();
	});

	it("reloads the month when the section no longer exists", () => {
		const { paid, saved, sectionResponse } = setup();

		paid.markSectionPaid("s-home", home);
		sectionResponse.error(new HttpErrorResponse({ status: 404 }));

		expect(saved).toHaveBeenCalledOnce();
	});

	it("sends nothing when every entry is already paid", () => {
		const { paid, service } = setup();

		paid.markSectionPaid("s-home", [rent]);

		expect(service.markSectionPaid).not.toHaveBeenCalled();
	});
});
