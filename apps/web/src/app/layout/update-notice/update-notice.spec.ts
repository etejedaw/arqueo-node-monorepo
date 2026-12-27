import "@testing-library/jest-dom/vitest";

import {
	SwUpdate,
	type UnrecoverableStateEvent,
	type VersionEvent
} from "@angular/service-worker";
import { render, screen, waitFor } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { Subject } from "rxjs";

import { PAGE_RELOADER, UpdateNotice } from "./update-notice";

const VERSION_READY: VersionEvent = {
	type: "VERSION_READY",
	currentVersion: { hash: "old" },
	latestVersion: { hash: "new" }
};

const UNRECOVERABLE: UnrecoverableStateEvent = {
	type: "UNRECOVERABLE_STATE",
	reason: "Missing chunk"
};

describe("UpdateNotice", () => {
	let versionUpdates: Subject<VersionEvent>;
	let unrecoverable: Subject<UnrecoverableStateEvent>;
	let activateUpdate: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
	let reloadPage: ReturnType<typeof vi.fn<() => void>>;

	beforeEach(() => {
		versionUpdates = new Subject();
		unrecoverable = new Subject();
		activateUpdate = vi
			.fn<() => Promise<boolean>>()
			.mockResolvedValue(true);
		reloadPage = vi.fn<() => void>();
	});

	async function renderNotice(isEnabled = true) {
		const view = await render(UpdateNotice, {
			providers: [
				{
					provide: SwUpdate,
					useValue: {
						isEnabled,
						versionUpdates,
						unrecoverable,
						activateUpdate
					}
				},
				{ provide: PAGE_RELOADER, useValue: reloadPage }
			]
		});
		return { ...view, user: userEvent.setup() };
	}

	function statusText() {
		return screen.getByRole("status").textContent?.trim();
	}

	function emit(update: () => void, fixture: { detectChanges(): void }) {
		update();
		fixture.detectChanges();
	}

	it("keeps an empty status region and no buttons until something happens", async () => {
		await renderNotice();

		expect(statusText()).toBe("");
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("announces a new version without moving the focus", async () => {
		const { fixture } = await renderNotice();
		const focusedBefore = document.activeElement;

		emit(() => versionUpdates.next(VERSION_READY), fixture);

		expect(screen.getByRole("status")).toHaveTextContent(
			"Hay una versión nueva de Arqueo."
		);
		expect(
			screen.getByRole("button", { name: "Recargar" })
		).toBeInTheDocument();
		expect(document.activeElement).toBe(focusedBefore);
	});

	it("ignores version events that are not ready to activate", async () => {
		const { fixture } = await renderNotice();

		emit(
			() =>
				versionUpdates.next({
					type: "VERSION_DETECTED",
					version: { hash: "new" }
				}),
			fixture
		);

		expect(statusText()).toBe("");
	});

	it("activates the new version and then reloads the page", async () => {
		const { fixture, user } = await renderNotice();
		emit(() => versionUpdates.next(VERSION_READY), fixture);

		await user.click(screen.getByRole("button", { name: "Recargar" }));

		await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1));
		expect(activateUpdate).toHaveBeenCalledTimes(1);
	});

	it("reloads even when activating the new version fails", async () => {
		activateUpdate.mockRejectedValue(new Error("No update"));
		const { fixture, user } = await renderNotice();
		emit(() => versionUpdates.next(VERSION_READY), fixture);

		await user.click(screen.getByRole("button", { name: "Recargar" }));

		await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1));
	});

	it("reloads only once on a double click", async () => {
		let finishActivation: (activated: boolean) => void = () => undefined;
		activateUpdate.mockReturnValue(
			new Promise(resolve => (finishActivation = resolve))
		);
		const { fixture, user } = await renderNotice();
		emit(() => versionUpdates.next(VERSION_READY), fixture);
		const reloadButton = screen.getByRole("button", { name: "Recargar" });

		await user.dblClick(reloadButton);
		fixture.detectChanges();

		expect(reloadButton).toHaveAttribute("aria-busy", "true");
		finishActivation(true);
		await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1));
		expect(activateUpdate).toHaveBeenCalledTimes(1);
	});

	it("can be dismissed until the next version", async () => {
		const { fixture, user } = await renderNotice();
		emit(() => versionUpdates.next(VERSION_READY), fixture);

		await user.click(screen.getByRole("button", { name: "Cerrar aviso" }));
		fixture.detectChanges();

		expect(statusText()).toBe("");
		expect(reloadPage).not.toHaveBeenCalled();
	});

	it("asks for a reload without a dismiss button when the app is in an unrecoverable state", async () => {
		const { fixture, user } = await renderNotice();
		emit(() => unrecoverable.next(UNRECOVERABLE), fixture);

		expect(screen.getByRole("status")).toHaveTextContent(
			"Arqueo necesita recargarse para seguir funcionando."
		);
		expect(
			screen.queryByRole("button", { name: "Cerrar aviso" })
		).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Recargar" }));

		expect(reloadPage).toHaveBeenCalledTimes(1);
		expect(activateUpdate).not.toHaveBeenCalled();
	});

	it("keeps the unrecoverable notice when a new version arrives afterwards", async () => {
		const { fixture } = await renderNotice();

		emit(() => unrecoverable.next(UNRECOVERABLE), fixture);
		emit(() => versionUpdates.next(VERSION_READY), fixture);

		expect(screen.getByRole("status")).toHaveTextContent(
			"Arqueo necesita recargarse para seguir funcionando."
		);
	});

	it("does nothing when the service worker is disabled", async () => {
		const { fixture } = await renderNotice(false);

		emit(() => versionUpdates.next(VERSION_READY), fixture);
		emit(() => unrecoverable.next(UNRECOVERABLE), fixture);

		expect(statusText()).toBe("");
		expect(versionUpdates.observed).toBe(false);
		expect(unrecoverable.observed).toBe(false);
	});
});
