import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";

import { UsersService } from "./users";

describe("UsersService", () => {
	let service: UsersService;
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		service = TestBed.inject(UsersService);
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("lists, creates and updates the accounts", () => {
		service.list().subscribe();
		expect(
			httpTesting.expectOne("/api/v1/admin/users").request.method
		).toBe("GET");

		const body = {
			name: "Camila",
			email: "camila@correo.cl",
			isAdmin: false
		};
		service.create(body).subscribe();
		const creation = httpTesting.expectOne("/api/v1/admin/users");
		expect(creation.request.method).toBe("POST");
		expect(creation.request.body).toEqual(body);

		service.update("u-1", { name: "Cami" }).subscribe();
		const update = httpTesting.expectOne("/api/v1/admin/users/u-1");
		expect(update.request.method).toBe("PATCH");
		expect(update.request.body).toEqual({ name: "Cami" });
	});

	it.each([
		{ password: "generada" },
		{ emailedTo: "camila@correo.cl", expiresInHours: 24 }
	])("resets a password and answers %j", reset => {
		let answer: unknown;
		service.resetPassword("u-1").subscribe(value => (answer = value));

		const request = httpTesting.expectOne(
			"/api/v1/admin/users/u-1/reset-password"
		);
		expect(request.request.method).toBe("POST");
		expect(request.request.body).toBeNull();
		request.flush(reset);

		expect(answer).toEqual(reset);
	});

	it.each([
		["deactivate", "PATCH", "/deactivate"],
		["reactivate", "PATCH", "/reactivate"],
		["remove", "DELETE", ""]
	] as const)("%ss an account without a value", (action, method, path) => {
		let emitted: unknown = "nothing";
		service[action]("u-1").subscribe(value => (emitted = value));

		const request = httpTesting.expectOne(`/api/v1/admin/users/u-1${path}`);
		expect(request.request.method).toBe(method);
		request.flush(null, { status: 204, statusText: "No Content" });

		expect(emitted).toBeUndefined();
	});
});
