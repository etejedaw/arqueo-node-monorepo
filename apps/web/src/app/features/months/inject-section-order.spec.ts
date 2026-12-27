import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Subject } from "rxjs";

import { type MonthRef, type Section } from "../../core/models";
import { ToastService } from "../../core/services/toast";
import { injectSectionOrder } from "./inject-section-order";
import { SectionsService } from "./sections";
import { sectionFixture } from "./testing/month-fixtures";

const december: MonthRef = { year: 2026, month: 12 };
const january: MonthRef = { year: 2027, month: 1 };

function sectionsNamed(...ids: string[]): Section[] {
	return ids.map(id => sectionFixture({ id }));
}

describe("injectSectionOrder", () => {
	function setup() {
		const month = signal(december);
		const sections = signal<Section[] | undefined>(
			sectionsNamed("a", "b", "c")
		);
		const saved = vi.fn();
		const requests: {
			month: MonthRef;
			ids: readonly string[];
			response: Subject<Section[]>;
		}[] = [];
		const toast = { error: vi.fn() };
		TestBed.configureTestingModule({
			providers: [
				{ provide: ToastService, useValue: toast },
				{
					provide: SectionsService,
					useValue: {
						reorder: (ref: MonthRef, ids: readonly string[]) => {
							const response = new Subject<Section[]>();
							requests.push({ month: ref, ids, response });
							return response;
						}
					}
				}
			]
		});
		const sectionOrder = TestBed.runInInjectionContext(() =>
			injectSectionOrder({ month, sections, saved })
		);
		TestBed.tick();
		const succeed = (index: number) => {
			requests[index].response.next([]);
			requests[index].response.complete();
		};
		const fail = (index: number, status: number) =>
			requests[index].response.error(new HttpErrorResponse({ status }));
		return {
			...sectionOrder,
			month,
			sections,
			saved,
			requests,
			toast,
			succeed,
			fail
		};
	}

	it("shows the new order at once and keeps it until the saved one loads", () => {
		const { order, move, sections, saved, requests, succeed } = setup();

		move("c", 0);
		expect(order()).toEqual(["c", "a", "b"]);
		expect(requests[0]).toMatchObject({
			month: december,
			ids: ["c", "a", "b"]
		});
		succeed(0);
		expect(saved).toHaveBeenCalledOnce();
		expect(order()).toEqual(["c", "a", "b"]);

		sections.set(sectionsNamed("c", "a", "b"));
		TestBed.tick();
		expect(order()).toBeNull();
	});

	it("sends only the last of the moves made while saving, once the first is saved", () => {
		const { order, move, saved, requests, succeed } = setup();

		move("c", 0);
		move("b", 0);
		move("a", 0);
		expect(requests).toHaveLength(1);
		succeed(0);

		expect(requests.map(({ ids }) => ids)).toEqual([
			["c", "a", "b"],
			["a", "b", "c"]
		]);
		expect(saved).not.toHaveBeenCalled();
		succeed(1);
		expect(saved).toHaveBeenCalledOnce();
		expect(order()).toEqual(["a", "b", "c"]);
	});

	it("keeps the order shown when the month reloads while saving", () => {
		const { order, move, sections } = setup();

		move("c", 0);
		sections.set(sectionsNamed("a", "b", "c"));
		TestBed.tick();

		expect(order()).toEqual(["c", "a", "b"]);
	});

	it("goes back to the loaded order when saving fails", () => {
		const { order, move, saved, toast, fail } = setup();

		move("c", 0);
		fail(0, 500);

		expect(order()).toBeNull();
		expect(toast.error).toHaveBeenCalledOnce();
		expect(saved).not.toHaveBeenCalled();
	});

	it("still tries the later move when the first one fails", () => {
		const { order, move, requests, fail, succeed } = setup();

		move("c", 0);
		move("b", 0);
		fail(0, 500);
		expect(requests[1].ids).toEqual(["b", "c", "a"]);
		succeed(1);

		expect(order()).toEqual(["b", "c", "a"]);
	});

	it("goes back to the last saved order when a later move fails", () => {
		const { order, move, saved, succeed, fail } = setup();

		move("c", 0);
		move("b", 0);
		succeed(0);
		fail(1, 500);

		expect(order()).toEqual(["c", "a", "b"]);
		expect(saved).toHaveBeenCalledOnce();
	});

	it("drops every pending move and reloads when the month changed elsewhere", () => {
		const { order, move, saved, requests, fail } = setup();

		move("c", 0);
		move("b", 0);
		fail(0, 409);

		expect(requests).toHaveLength(1);
		expect(order()).toBeNull();
		expect(saved).toHaveBeenCalledOnce();
	});

	it("finishes saving a month that is no longer shown without touching the new one", () => {
		const { order, move, month, saved, requests, succeed } = setup();

		move("c", 0);
		move("b", 0);
		month.set(january);
		expect(order()).toBeNull();
		succeed(0);

		expect(requests[1]).toMatchObject({
			month: december,
			ids: ["b", "c", "a"]
		});
		succeed(1);
		expect(order()).toBeNull();
		expect(saved).not.toHaveBeenCalled();
	});
});
