import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { environment } from "../../../environments/environment";
import { DISMISSED_VERSION_STORAGE_KEY } from "../../core/services/updates";
import { ReleaseNotice } from "./release-notice";

const UPDATE_URL = "/api/v1/releases/update";

describe("ReleaseNotice", () => {
	let httpTesting: HttpTestingController;

	beforeEach(() => {
		localStorage.clear();
	});

	afterEach(() => {
		httpTesting.verify();
		localStorage.clear();
	});

	async function renderNotice(availableVersion: string | null) {
		const { fixture } = await render(ReleaseNotice, {
			providers: [provideHttpClient(), provideHttpClientTesting()],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
			}
		});
		httpTesting
			.expectOne(UPDATE_URL)
			.flush({ installedVersion: "1.1.0", availableVersion });
		await fixture.whenStable();
	}

	function notice() {
		return screen.queryByRole("region", {
			name: "Versión nueva disponible"
		});
	}

	it("says which version is available and links to what it brings", async () => {
		await renderNotice("1.2.0");

		expect(notice()).toHaveTextContent(
			/Arqueo 1\.2 ya está disponible\.\s+Tu servidor tiene la 1\.1\./
		);
		expect(
			screen.getByRole("link", { name: /Ver qué trae/ })
		).toHaveAttribute("href", `${environment.projectSiteUrl}changelog/`);
	});

	it("shows nothing when the instance is up to date", async () => {
		await renderNotice(null);

		expect(notice()).not.toBeInTheDocument();
	});

	it("shows nothing when the check fails", async () => {
		const { fixture } = await render(ReleaseNotice, {
			providers: [provideHttpClient(), provideHttpClientTesting()],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
			}
		});
		httpTesting
			.expectOne(UPDATE_URL)
			.flush(null, { status: 500, statusText: "Server Error" });
		await fixture.whenStable();

		expect(notice()).not.toBeInTheDocument();
	});

	it("hides a dismissed version and remembers it", async () => {
		await renderNotice("1.2.0");

		await userEvent.click(
			screen.getByRole("button", {
				name: "Ocultar el aviso de esta versión"
			})
		);

		expect(notice()).not.toBeInTheDocument();
		expect(localStorage.getItem(DISMISSED_VERSION_STORAGE_KEY)).toBe(
			"1.2.0"
		);
	});

	it("comes back with the next version", async () => {
		localStorage.setItem(DISMISSED_VERSION_STORAGE_KEY, "1.2.0");

		await renderNotice("1.3.0");

		expect(notice()).toHaveTextContent("Arqueo 1.3 ya está disponible.");
	});
});
