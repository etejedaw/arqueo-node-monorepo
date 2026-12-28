import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type VersionReleases } from "../../../core/models";
import { ReleasesPage } from "./releases-page";

const RELEASES_URL = "/api/v1/releases";

const VERSIONS: VersionReleases[] = [
	{
		version: "1.1.0",
		releases: [
			{
				date: "2026-12-28",
				tag: "Lanzamiento",
				title: "Arqueo 1.1",
				icon: "rocket_launch",
				pitch: "Arqueo estrena página.",
				highlights: ["Un mes de ejemplo que funciona."]
			}
		]
	},
	{
		version: "1.0.0",
		releases: [
			{
				date: "2026-12-01",
				tag: "Libro",
				title: "Tu mes completo",
				icon: "menu_book",
				pitch: "Todo en un lugar.",
				highlights: ["Marca lo que ya pagaste."]
			}
		]
	}
];

describe("ReleasesPage", () => {
	let httpTesting: HttpTestingController;

	beforeEach(async () => {
		await render(ReleasesPage, {
			providers: [provideHttpClient(), provideHttpClientTesting()],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
			}
		});
	});

	afterEach(() => {
		httpTesting.verify();
	});

	it("shows the entries of every version", async () => {
		expect(screen.getByRole("status")).toHaveTextContent(
			"Cargando las novedades"
		);
		httpTesting.expectOne(RELEASES_URL).flush(VERSIONS);

		const latest = within(
			await screen.findByRole("region", { name: "1.1.0" })
		);
		expect(
			latest.getByRole("heading", { name: "Arqueo 1.1" })
		).toBeInTheDocument();
		expect(latest.getByText("28 de diciembre de 2026")).toBeInTheDocument();
		expect(
			latest.getByText("Un mes de ejemplo que funciona.")
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Mostrar más" })
		).not.toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "1.0.0" })).getByRole(
				"heading",
				{ name: "Tu mes completo" }
			)
		).toBeInTheDocument();
	});

	it("shows five entries at a time, across versions, and moves the focus to the first new one", async () => {
		const [template] = VERSIONS[0].releases;
		const entries = (from: number, to: number) =>
			Array.from({ length: to - from + 1 }, (_, index) => ({
				...template,
				title: `Novedad ${from + index}`
			}));
		httpTesting.expectOne(RELEASES_URL).flush([
			{ version: "1.1.0", releases: entries(1, 3) },
			{ version: "1.0.0", releases: entries(4, 7) }
		]);
		const more = await screen.findByRole("button", { name: "Mostrar más" });
		expect(screen.getAllByRole("article")).toHaveLength(5);
		expect(
			within(screen.getByRole("region", { name: "1.0.0" })).getAllByRole(
				"article"
			)
		).toHaveLength(2);

		await userEvent.click(more);

		expect(screen.getAllByRole("article")).toHaveLength(7);
		expect(
			screen.getByRole("heading", { name: "Novedad 6" })
		).toHaveFocus();
		expect(
			screen.queryByRole("button", { name: "Mostrar más" })
		).not.toBeInTheDocument();
	});

	it("explains when there is nothing yet", async () => {
		httpTesting.expectOne(RELEASES_URL).flush([]);

		expect(
			await screen.findByText("Todavía no hay novedades")
		).toBeInTheDocument();
	});

	it("offers a retry when the load fails", async () => {
		httpTesting
			.expectOne(RELEASES_URL)
			.flush(null, { status: 500, statusText: "Server Error" });

		await userEvent.click(
			await screen.findByRole("button", { name: "Reintentar" })
		);
		TestBed.tick();
		httpTesting.expectOne(RELEASES_URL).flush(VERSIONS);

		expect(
			await screen.findByRole("region", { name: "1.1.0" })
		).toBeInTheDocument();
	});
});
