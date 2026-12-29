import "@testing-library/jest-dom/vitest";

import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular";

import { type ActivityEvent, type AuditedEvent } from "../../../../core/models";
import { ActivityEventRow } from "./activity-event";

const own: ActivityEvent = {
	id: "e-1",
	type: "login_succeeded",
	createdAt: "2026-12-28T17:05:00.000Z",
	ip: "203.0.113.10",
	userAgent: "Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1",
	appName: null,
	appHost: null,
	changedFields: null,
	byAdmin: false
};
const ada = { id: "u-ada", name: "Ada Lovelace", email: "ada@arqueo.test" };
const grace = { id: "u-grace", name: "Grace", email: "grace@arqueo.test" };
const audited: AuditedEvent = {
	...own,
	email: null,
	account: ada,
	accountDeleted: false,
	actor: ada,
	actorDeleted: false
};

describe("ActivityEventRow", () => {
	async function textOf(event: ActivityEvent | AuditedEvent) {
		const { container } = await render(ActivityEventRow, {
			inputs: { event },
			providers: [provideRouter([])]
		});
		return container.textContent.replace(/\s+/g, " ");
	}

	it("tells what happened, when in Santiago, on which device and from which IP", async () => {
		const text = await textOf(own);

		expect(text).toContain("Iniciaste sesión");
		expect(text).toContain("28 de diciembre de 2026");
		expect(text).toContain("14:05");
		expect(text).toContain("Safari en iPhone · 203.0.113.10");
		expect(text).not.toContain("Lo hizo");
	});

	it("says that an admin did it and what changed, without a device", async () => {
		const text = await textOf({
			...own,
			type: "user_updated",
			changedFields: ["email", "role"],
			byAdmin: true,
			ip: null,
			userAgent: null
		});

		expect(text).toContain(
			"Se cambiaron los datos de tu cuenta: email y rol"
		);
		expect(text).toContain("Lo hizo un administrador");
		expect(text).not.toContain("Dispositivo desconocido");
	});

	it("names the connected app with its domain", async () => {
		expect(
			await textOf({
				...own,
				type: "app_connected",
				appName: "Claude",
				appHost: "claude.ai"
			})
		).toContain("Conectaste Claude (claude.ai)");
	});

	it("highlights a reused token as an alert with what to do", async () => {
		const text = await textOf({ ...own, type: "refresh_token_reused" });

		expect(text).toContain("Alerta: Alguien pudo haber copiado tu sesión");
		expect(text).toContain("cambia tu contraseña");
		expect(
			screen.getByRole("link", { name: "Cambiar mi contraseña" })
		).toHaveAttribute("href", "/account/security");
	});

	it("does not repeat to an admin that the person did it on their own account", async () => {
		expect(await textOf(audited)).not.toContain("Lo hizo");
	});

	it("tells an admin whose account it is and who else did it", async () => {
		const text = await textOf({
			...audited,
			type: "password_reset",
			actor: grace
		});

		expect(text).toContain("Ada Lovelace (ada@arqueo.test)");
		expect(text).toContain("Lo hizo Grace (grace@arqueo.test)");
	});

	it("shows an admin the email of an attempt without an account", async () => {
		expect(
			await textOf({
				...audited,
				type: "login_failed",
				email: "nadie@arqueo.test",
				account: null,
				actor: null
			})
		).toContain("nadie@arqueo.test (sin cuenta)");
	});

	it("shows a deleted person as a deleted account", async () => {
		const text = await textOf({
			...audited,
			type: "user_deleted",
			ip: null,
			userAgent: null,
			account: null,
			accountDeleted: true
		});

		expect(text).toContain("Borrado de una cuenta");
		expect(text).toContain("Cuenta borrada");
	});

	it("shows a deleted admin as a deleted account", async () => {
		expect(
			await textOf({
				...audited,
				type: "password_reset",
				actor: null,
				actorDeleted: true
			})
		).toContain("Lo hizo una cuenta borrada");
	});
});
