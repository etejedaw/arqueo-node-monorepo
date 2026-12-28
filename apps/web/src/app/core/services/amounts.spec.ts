import { TestBed } from "@angular/core/testing";

import { AMOUNTS_START_HIDDEN, AmountsService } from "./amounts";

describe("AmountsService", () => {
	function amounts() {
		TestBed.configureTestingModule({
			providers: [{ provide: AMOUNTS_START_HIDDEN, useValue: true }]
		});
		return TestBed.inject(AmountsService);
	}

	it("starts with the amounts hidden and shows them on demand", () => {
		const service = amounts();
		expect(service.hidden()).toBe(true);

		service.toggle();
		expect(service.hidden()).toBe(false);

		service.toggle();
		expect(service.hidden()).toBe(true);
	});

	it("hides them again when it is reset", () => {
		const service = amounts();
		service.toggle();

		service.reset();

		expect(service.hidden()).toBe(true);
	});
});
