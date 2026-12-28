import "@testing-library/jest-dom/vitest";

import { HttpErrorResponse } from "@angular/common/http";
import {
	ActivatedRoute,
	convertToParamMap,
	provideRouter
} from "@angular/router";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { of, Subject, throwError } from "rxjs";

import {
	type ConnectionDecision,
	type ConnectionRequest
} from "../../../core/models";
import { ConnectService } from "../connect";
import { ConnectPage } from "./connect-page";

const claudeRequest: ConnectionRequest = {
	clientName: "Claude",
	clientHost: "claude.ai",
	redirectHost: "claude.com",
	scopes: ["finances:read", "finances:write"]
};

describe("ConnectPage", () => {
	const connect = {
		find: vi.fn(),
		approve: vi.fn(),
		deny: vi.fn(),
		leaveTo: vi.fn()
	};

	beforeEach(() => {
		vi.resetAllMocks();
		connect.find.mockReturnValue(of(claudeRequest));
	});

	async function renderPage() {
		await render(ConnectPage, {
			providers: [
				provideRouter([]),
				{ provide: ConnectService, useValue: connect },
				{
					provide: ActivatedRoute,
					useValue: {
						snapshot: {
							paramMap: convertToParamMap({ uid: "abc" })
						}
					}
				}
			]
		});
	}

	it("tells which app asks, what it can do and where it leads", async () => {
		await renderPage();

		expect(connect.find).toHaveBeenCalledWith("abc");
		expect(screen.getByText("Claude")).toBeInTheDocument();
		expect(screen.getByText("claude.ai")).toBeInTheDocument();
		expect(screen.getByText("claude.com")).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});

	it.each([
		["Permitir", "approve", ["abc", true]],
		["Rechazar", "deny", ["abc"]]
	] as const)("goes back to the app after %s", async (name, action, sent) => {
		connect[action].mockReturnValue(of({ redirectTo: "/back" }));
		await renderPage();

		await userEvent.click(screen.getByRole("button", { name }));

		expect(connect[action]).toHaveBeenCalledWith(...sent);
		expect(connect.leaveTo).toHaveBeenCalledWith("/back");
	});

	it("lets the user allow only reading", async () => {
		connect.approve.mockReturnValue(of({ redirectTo: "/back" }));
		await renderPage();

		await userEvent.click(screen.getByRole("radio", { name: "Solo ver" }));
		expect(screen.getAllByRole("listitem")).toHaveLength(1);
		await userEvent.click(screen.getByRole("button", { name: "Permitir" }));

		expect(connect.approve).toHaveBeenCalledWith("abc", false);
	});

	it("does not offer changes the app did not ask for", async () => {
		connect.find.mockReturnValue(
			of({ ...claudeRequest, scopes: ["finances:read"] })
		);
		connect.approve.mockReturnValue(of({ redirectTo: "/back" }));
		await renderPage();

		expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Permitir" }));

		expect(connect.approve).toHaveBeenCalledWith("abc", false);
	});

	it("sends a single decision while the first one is on its way", async () => {
		connect.approve.mockReturnValue(new Subject<ConnectionDecision>());
		await renderPage();

		await userEvent.click(screen.getByRole("button", { name: "Permitir" }));
		await userEvent.click(screen.getByRole("button", { name: "Rechazar" }));

		expect(connect.approve).toHaveBeenCalledTimes(1);
		expect(connect.deny).not.toHaveBeenCalled();
	});

	it("explains a failed decision and lets the user try again", async () => {
		connect.approve.mockReturnValue(
			throwError(() => new HttpErrorResponse({ status: 500 }))
		);
		await renderPage();

		await userEvent.click(screen.getByRole("button", { name: "Permitir" }));

		expect(screen.getByRole("alert")).toHaveTextContent(
			"No pudimos completar la conexión"
		);
		expect(
			screen.getByRole("button", { name: "Permitir" })
		).toBeInTheDocument();
	});

	it("explains that an expired request has to start again", async () => {
		connect.find.mockReturnValue(
			throwError(() => new HttpErrorResponse({ status: 404 }))
		);
		await renderPage();

		expect(
			screen.getByRole("heading", { name: "Esta solicitud ya no sirve" })
		).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("offers a retry when the request cannot be loaded", async () => {
		connect.find.mockReturnValueOnce(
			throwError(() => new HttpErrorResponse({ status: 500 }))
		);
		await renderPage();

		await userEvent.click(
			screen.getByRole("button", { name: "Reintentar" })
		);

		expect(
			await screen.findByRole("button", { name: "Permitir" })
		).toBeInTheDocument();
	});
});
