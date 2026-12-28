import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { of } from "rxjs";

import { type UserSession } from "../../../../core/models";
import { DialogService } from "../../../../core/services/dialog";
import { ToastService } from "../../../../core/services/toast";
import { CloseSessionsDialog } from "../close-sessions-dialog/close-sessions-dialog";
import { SessionsList } from "./sessions-list";

const SESSIONS_URL = "/api/v1/users/me/sessions";
const laptop: UserSession = {
	id: "s-laptop",
	userAgent: "Mozilla/5.0 (Macintosh) Gecko/20100101 Firefox/140.0",
	createdAt: "2026-12-01T12:00:00.000Z",
	lastUsedAt: "2026-12-28T12:00:00.000Z",
	isCurrent: true
};
const phone: UserSession = {
	id: "s-phone",
	userAgent: "Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1",
	createdAt: "2026-12-03T12:00:00.000Z",
	lastUsedAt: "2026-12-27T12:00:00.000Z",
	isCurrent: false
};
const CLOSE_PHONE =
	"Cerrar la sesión de Safari en iPhone, abierta el 3 de diciembre de 2026";

describe("SessionsList", () => {
	const toast = { success: vi.fn(), error: vi.fn() };
	const dialogs = { open: vi.fn() };
	let httpTesting: HttpTestingController;

	beforeEach(async () => {
		vi.clearAllMocks();
		await render(SessionsList, {
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: ToastService, useValue: toast },
				{ provide: DialogService, useValue: dialogs }
			],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
			}
		});
	});

	afterEach(() => {
		httpTesting.verify();
	});

	async function answerWith(sessions: UserSession[]) {
		TestBed.tick();
		httpTesting.expectOne(SESSIONS_URL).flush(sessions);
		await screen.findByRole("list", { name: "Sesiones abiertas" });
	}

	it("marks this device and offers to close only the others", async () => {
		await answerWith([laptop, phone]);

		const [current, other] = screen.getAllByRole("listitem");
		expect(current).toHaveTextContent("Firefox en Mac");
		expect(current).toHaveTextContent("Este dispositivo");
		expect(within(current).queryByRole("button")).not.toBeInTheDocument();
		expect(
			within(other).getByRole("button", { name: CLOSE_PHONE })
		).toBeInTheDocument();
	});

	it("does not offer to close the others when there are none", async () => {
		await answerWith([laptop]);

		expect(
			screen.queryByRole("button", { name: "Cerrar las otras sesiones" })
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Cerrar todas las sesiones" })
		).toBeInTheDocument();
	});

	it("closes a device once and refreshes the list", async () => {
		await answerWith([laptop, phone]);

		await userEvent
			.setup()
			.dblClick(screen.getByRole("button", { name: CLOSE_PHONE }));
		httpTesting
			.expectOne(`${SESSIONS_URL}/${phone.id}`)
			.flush(null, { status: 204, statusText: "No Content" });
		await answerWith([laptop]);

		expect(toast.success).toHaveBeenCalledExactlyOnceWith(
			"Cerramos la sesión de Safari en iPhone."
		);
		expect(screen.getAllByRole("listitem")).toHaveLength(1);
	});

	it("refreshes the list when the device was already closed", async () => {
		await answerWith([laptop, phone]);

		await userEvent
			.setup()
			.click(screen.getByRole("button", { name: CLOSE_PHONE }));
		httpTesting.expectOne(`${SESSIONS_URL}/${phone.id}`).flush(
			{
				statusCode: 404,
				code: "SESSION_NOT_FOUND",
				message: "The session does not exist"
			},
			{ status: 404, statusText: "Not Found" }
		);
		await answerWith([laptop]);

		expect(toast.error).toHaveBeenCalledWith("Esa sesión ya se cerró.");
	});

	it.each([
		["Cerrar las otras sesiones", "others"],
		["Cerrar todas las sesiones", "all"]
	])("asks before %s", async (name, scope) => {
		dialogs.open.mockReturnValue({ afterClosed: of({ changed: false }) });
		await answerWith([laptop, phone]);

		await userEvent.setup().click(screen.getByRole("button", { name }));

		expect(dialogs.open).toHaveBeenCalledExactlyOnceWith(
			CloseSessionsDialog,
			{ data: { scope } }
		);
	});

	it("offers a retry when the list fails", async () => {
		httpTesting
			.expectOne(SESSIONS_URL)
			.flush(null, { status: 500, statusText: "Error" });

		await userEvent
			.setup()
			.click(await screen.findByRole("button", { name: "Reintentar" }));
		await answerWith([laptop]);

		expect(screen.getAllByRole("listitem")).toHaveLength(1);
	});
});
