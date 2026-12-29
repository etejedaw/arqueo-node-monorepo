import "@testing-library/jest-dom/vitest";

import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting,
	type TestRequest
} from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { render, screen, waitFor, within } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";

import { type ContactLink, type UserRole } from "../../core/models";
import { AuthService } from "../../core/services/auth";
import { ContactsPage } from "./contacts-page/contacts-page";

const NOW = "2026-12-08T12:00:00.000Z";
const LINKS = "/api/v1/contact-links";
const TIMES = { createdAt: NOW, updatedAt: NOW, deletedAt: null };
const CONTACTS = [
	{ id: "c-prici", name: "Prici", alias: null, email: null, ...TIMES }
];
const USERS = [
	{ id: "u-ada", name: "Ada" },
	{ id: "u-camila", name: "Camila" },
	{ id: "u-pedro", name: "Pedro", deletedAt: NOW }
].map(user => ({
	...TIMES,
	email: `${user.id}@correo.cl`,
	isAdmin: false,
	...user
}));

describe("Contact links interaction", () => {
	let httpTesting: HttpTestingController;
	let links: ContactLink[];

	function answer(req: TestRequest) {
		const { method, url, body } = req.request;
		if (method === "PUT") {
			links = [{ contactId: "c-prici", userId: body.userId }];
			return req.flush(links[0]);
		}
		if (method === "DELETE") {
			links = [];
			return req.flush(null, { status: 204, statusText: "No Content" });
		}
		const lists: Record<string, object[]> = {
			"/api/v1/contacts": CONTACTS,
			"/api/v1/admin/users": USERS,
			[LINKS]: links
		};
		return req.flush(lists[url]);
	}

	function answerPending() {
		httpTesting
			.match(() => true)
			.filter(req => !req.cancelled)
			.forEach(answer);
	}

	async function untilVisible(assertion: () => void) {
		await waitFor(() => {
			TestBed.tick();
			answerPending();
			assertion();
		});
	}

	async function renderAs(role: UserRole) {
		await render(ContactsPage, {
			providers: [provideHttpClient(), provideHttpClientTesting()],
			configureTestBed: testBed => {
				httpTesting = testBed.inject(HttpTestingController);
				testBed.inject(AuthService).loadUser().subscribe();
				httpTesting.expectOne("/api/v1/users/me").flush({
					id: "u-ada",
					name: "Ada",
					email: "u-ada@correo.cl",
					role
				});
			}
		});
	}

	beforeEach(() => {
		links = [];
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: false,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn()
			}))
		);
	});

	afterEach(() => {
		answerPending();
		httpTesting.verify();
		vi.unstubAllGlobals();
	});

	it("lets an admin link a contact with an active account and unlink it", async () => {
		const user = userEvent.setup();
		await renderAs("admin");
		await untilVisible(() =>
			expect(
				screen.getByRole("button", {
					name: "Vincular con una cuenta Prici"
				})
			).toBeInTheDocument()
		);

		await user.click(
			screen.getByRole("button", {
				name: "Vincular con una cuenta Prici"
			})
		);
		const dialog = within(
			await screen.findByRole("dialog", { name: "Vincular a Prici" })
		);
		expect(dialog.getAllByRole("radio")).toHaveLength(1);
		await user.click(dialog.getByRole("radio", { name: /Camila/ }));
		await user.click(dialog.getByRole("button", { name: "Vincular" }));

		await untilVisible(() =>
			expect(
				screen.getByText("Vinculado con la cuenta de Camila")
			).toBeInTheDocument()
		);
		await user.click(
			screen.getByRole("button", {
				name: "Desvincular de su cuenta Prici"
			})
		);
		await untilVisible(() =>
			expect(
				screen.queryByText("Vinculado con la cuenta de Camila")
			).not.toBeInTheDocument()
		);
	});

	it("neither offers it to a common user nor asks for the accounts", async () => {
		await renderAs("user");
		TestBed.tick();
		httpTesting.expectNone("/api/v1/admin/users");
		httpTesting.expectNone(LINKS);

		await untilVisible(() =>
			expect(
				screen.getByRole("button", { name: "Editar Prici" })
			).toBeInTheDocument()
		);

		expect(
			screen.queryByRole("button", { name: /incular/ })
		).not.toBeInTheDocument();
	});
});
