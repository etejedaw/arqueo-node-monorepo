import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type ConnectedApp } from "../../../../core/models";
import { ConnectedApps } from "./connected-apps";

const CONNECTIONS_URL = "/api/v1/oauth/connections";

const claude: ConnectedApp = {
	id: "k-claude",
	clientName: "Claude",
	clientHost: "claude.ai",
	scopes: ["finances:read", "finances:write"],
	createdAt: "2026-12-02T01:00:00.000Z",
	expiresAt: "2026-12-31T12:00:00.000Z"
};
const reader: ConnectedApp = {
	id: "k-reader",
	clientName: "lector.test",
	clientHost: "lector.test",
	scopes: ["finances:read"],
	createdAt: "2026-11-20T12:00:00.000Z",
	expiresAt: "2026-12-20T12:00:00.000Z"
};

describe("ConnectedApps", () => {
	let httpTesting: HttpTestingController;

	beforeEach(async () => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
		await render(ConnectedApps, {
			providers: [provideHttpClient(), provideHttpClientTesting()]
		});
		httpTesting = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	async function answerWith(apps: ConnectedApp[]) {
		await waitFor(() => {
			httpTesting.expectOne(CONNECTIONS_URL).flush(apps);
		});
	}

	it("says it is loading until the apps arrive", async () => {
		expect(screen.getByRole("status")).toHaveTextContent(
			"Cargando tus apps conectadas"
		);

		await answerWith([claude]);

		expect(await screen.findByRole("listitem")).toBeInTheDocument();
		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});

	it("shows who each app is, what it can do and its dates in Santiago", async () => {
		await answerWith([claude, reader]);

		const [first, second] = await screen.findAllByRole("listitem");
		expect(within(first).getByText("Claude")).toBeInTheDocument();
		expect(within(first).getByText("claude.ai")).toBeInTheDocument();
		expect(first).toHaveTextContent("Ver y modificar");
		expect(first).toHaveTextContent(
			"Conectada el 1 de diciembre de 2026 · Vence el 31 de diciembre de 2026"
		);
		expect(second).toHaveTextContent("Solo ver");
		expect(within(second).getAllByText("lector.test")).toHaveLength(1);
	});

	it("explains that there are no connected apps", async () => {
		await answerWith([]);

		expect(
			await screen.findByText(/No tienes apps conectadas/)
		).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("offers a retry when the apps cannot be loaded", async () => {
		httpTesting
			.expectOne(CONNECTIONS_URL)
			.flush(null, { status: 500, statusText: "Server Error" });

		await userEvent
			.setup()
			.click(await screen.findByRole("button", { name: "Reintentar" }));
		await answerWith([claude]);

		expect(await screen.findByText("Claude")).toBeInTheDocument();
	});

	it("removes an app only after confirming it", async () => {
		const user = userEvent.setup();
		await answerWith([claude]);

		await user.click(
			await screen.findByRole("button", {
				name: "Desconectar Claude, conectada el 1 de diciembre de 2026"
			})
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Desconectar Claude"
		});
		await user.click(
			within(dialog).getByRole("button", { name: "Desconectar" })
		);
		httpTesting
			.expectOne(`${CONNECTIONS_URL}/k-claude`)
			.flush(null, { status: 204, statusText: "No Content" });
		await answerWith([]);

		expect(
			await screen.findByText(/No tienes apps conectadas/)
		).toBeInTheDocument();
	});

	it("keeps the app when it is cancelled", async () => {
		const user = userEvent.setup();
		await answerWith([claude]);

		await user.click(
			await screen.findByRole("button", { name: /^Desconectar Claude/ })
		);
		await user.click(
			await screen.findByRole("button", { name: "Cancelar" })
		);

		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(screen.getByText("Claude")).toBeInTheDocument();
	});
});
