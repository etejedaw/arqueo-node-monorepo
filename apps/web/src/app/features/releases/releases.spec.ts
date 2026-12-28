import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { ReleasesService } from "./releases";

describe("ReleasesService", () => {
	it("lists the releases of the installed version", () => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		const httpTesting = TestBed.inject(HttpTestingController);
		const onReleases = vi.fn();

		TestBed.inject(ReleasesService).list().subscribe(onReleases);
		const request = httpTesting.expectOne("/api/v1/releases");
		request.flush([{ version: "1.0.0", releases: [] }]);

		expect(request.request.method).toBe("GET");
		expect(onReleases).toHaveBeenCalledWith([
			{ version: "1.0.0", releases: [] }
		]);
		httpTesting.verify();
	});
});
