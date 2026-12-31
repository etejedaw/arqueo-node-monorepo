import "@testing-library/jest-dom/vitest";

import { type HttpTestingController } from "@angular/common/http/testing";
import { screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type SummaryVersion } from "../../../../core/models";
import {
	PRICI_ID,
	versionFixture
} from "../../testing/contact-summary-fixtures";
import { failWith, renderDialog } from "../../testing/render-dialog";
import { VersionDialog } from "./version-dialog";

const VERSION_URL = `/api/v1/periods/2026/12/contacts/${PRICI_ID}/summary/versions/1`;

describe("VersionDialog", () => {
	let httpTesting: HttpTestingController;

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	async function open() {
		({ httpTesting } = await renderDialog(VersionDialog, {
			month: { year: 2026, month: 12 },
			contactId: PRICI_ID,
			number: 1
		}));
	}

	function answer(extra: Partial<SummaryVersion> = {}) {
		httpTesting.expectOne(VERSION_URL).flush(versionFixture(extra));
	}

	it("shows what was saved, without anything to edit", async () => {
		await open();
		expect(screen.getByRole("status")).toHaveTextContent(
			"Cargando la versión"
		);
		answer();

		const shared = within(
			await screen.findByRole("region", { name: "Compartido" })
		);
		expect(shared.getByText("Arriendo guardado")).toBeInTheDocument();
		const owed = within(screen.getByRole("region", { name: "Me debe" }));
		expect(owed.getByText("cuota 3 de 8")).toBeInTheDocument();
		const adjustments = within(
			screen.getByRole("region", { name: "Ajustes" })
		);
		expect(adjustments.getAllByText("−$10.000")).toHaveLength(2);
		expect(screen.getByText("$500.000")).toBeInTheDocument();
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			/El resumen de Priscila, guardado el/
		);
		expect(
			screen.queryByRole("button", { name: /ajuste/ })
		).not.toBeInTheDocument();
	});

	it("leaves out the groups that were empty", async () => {
		await open();
		answer({ adjustments: { lines: [], subtotal: 0 } });

		await screen.findByRole("region", { name: "Compartido" });
		expect(
			screen.queryByRole("region", { name: "Ajustes" })
		).not.toBeInTheDocument();
	});

	it("says that the version is gone, without offering a retry", async () => {
		await open();
		httpTesting
			.expectOne(VERSION_URL)
			.flush(...failWith("SUMMARY_VERSION_NOT_FOUND", 404));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Esta versión ya no existe."
		);
		expect(
			screen.queryByRole("button", { name: "Reintentar" })
		).not.toBeInTheDocument();
	});

	it("loads it again after a failure", async () => {
		await open();
		httpTesting
			.expectOne(VERSION_URL)
			.flush(null, { status: 500, statusText: "Error" });

		await userEvent
			.setup()
			.click(await screen.findByRole("button", { name: "Reintentar" }));
		await waitFor(() => answer());
		expect(await screen.findByText("$500.000")).toBeInTheDocument();
	});
});
