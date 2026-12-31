import { DataSource } from "typeorm";

import { Adjustment } from "../../src/adjustments/entities/adjustment.entity";
import { LoggedEmail } from "../../src/email-log/entities/logged-email.entity";
import { SummaryPayment } from "../../src/summary-versions/entities/summary-payment.entity";
import { SummaryVersion } from "../../src/summary-versions/entities/summary-version.entity";
import { User } from "../../src/users/entities/user.entity";
import { testApp, useTestApp } from "../helpers/app.helper";
import {
	monthPath,
	send,
	setupMonths,
	UNKNOWN_ID
} from "../helpers/contacts.helper";
import {
	createAdjustment,
	createContact,
	createSection,
	createSeries,
	createTransaction,
	createTransactionItem
} from "../helpers/factories.helper";
import {
	expectError,
	expectUnknownFields,
	expectValidationError
} from "../helpers/http.helper";

const MONTH = 12;
const EMAIL = "prici@example.com";
const STALE_REVISION = "0".repeat(64);

interface SummaryBody {
	total: number;
	revision: string;
	payment: { status: string; paid: number; pending: number };
	lastEmail: { version: unknown; hasChanged: boolean } | null;
}

interface PaymentBody {
	id: string;
	paidAt: string;
	amount: number;
	versionNumber: number;
	isLatest?: boolean;
}

interface HistoryBody {
	versions: {
		number: number;
		total: number;
		revision: string;
		createdAt: string;
	}[];
	emails: { id: string; versionNumber: number | null }[];
	payments: PaymentBody[];
}

useTestApp();

async function setup(email: string | null = EMAIL) {
	const { userId, authorization, months } = await setupMonths(MONTH);
	const contact = await createContact(userId, { email });
	const periodId = months[0].id;
	const adjustment = await createAdjustment(periodId, contact.id, {
		description: "Arriendo",
		amount: 350_000
	});
	const path = summaryPath(contact.id);

	return {
		userId,
		authorization,
		periodId,
		contact,
		path,
		async setTotal(amount: number) {
			await repositoryOf(Adjustment).update(adjustment.id, { amount });
		},
		async summary() {
			const response = await send("get", path, authorization);
			expect(response.status).toBe(200);
			return response.body as SummaryBody;
		},
		async history() {
			const response = await send(
				"get",
				`${path}/history`,
				authorization
			);
			expect(response.status).toBe(200);
			return response.body as HistoryBody;
		},
		async email() {
			const response = await send("post", `${path}/email`, authorization);
			expect(response.status).toBe(204);
		},
		async save(revision: string) {
			return await send("post", `${path}/versions`, authorization, {
				revision
			});
		},
		async pay(revision: string) {
			return await send("post", `${path}/payments`, authorization, {
				revision
			});
		},
		async undo(paymentId: string) {
			return await send(
				"delete",
				`${path}/payments/${paymentId}`,
				authorization
			);
		}
	};
}

type Account = Awaited<ReturnType<typeof setup>>;

function summaryPath(contactId: string, month = MONTH): string {
	return monthPath(month, `/contacts/${contactId}/summary`);
}

function repositoryOf<Entity extends object>(entity: new () => Entity) {
	return testApp().get(DataSource).getRepository(entity);
}

async function payCurrent(account: Account): Promise<PaymentBody> {
	const { revision } = await account.summary();
	const response = await account.pay(revision);
	expect(response.status).toBe(201);

	return response.body as PaymentBody;
}

describe("sending, paying and sending again", () => {
	it("registers the difference when the summary changed after it was paid", async () => {
		const account = await setup();
		await account.email();
		const first = await payCurrent(account);
		expect(first).toEqual({
			id: expect.any(String) as string,
			paidAt: expect.any(String) as string,
			amount: 350_000,
			versionNumber: 1
		});
		expect((await account.summary()).payment).toEqual({
			status: "paid",
			paid: 350_000,
			pending: 0
		});

		await account.setTotal(358_000);
		expect(await account.summary()).toMatchObject({
			payment: { status: "underpaid", paid: 350_000, pending: 8_000 },
			lastEmail: {
				hasChanged: true,
				version: { number: 1, total: 350_000 }
			}
		});

		await account.email();
		const second = await payCurrent(account);

		expect(second).toMatchObject({ amount: 8_000, versionNumber: 2 });
		expect(await account.summary()).toMatchObject({
			payment: { status: "paid", paid: 358_000, pending: 0 },
			lastEmail: { version: { number: 2, total: 358_000 } }
		});
		const history = await account.history();
		expect(history.versions.map(({ number }) => number)).toEqual([2, 1]);
		expect(history.emails).toEqual([
			{
				id: expect.any(String) as string,
				sentAt: expect.any(String) as string,
				to: EMAIL,
				cc: [],
				versionNumber: 2
			},
			expect.objectContaining({ versionNumber: 1 })
		]);
		expect(history.payments).toEqual([
			{ ...second, isLatest: true },
			{ ...first, isLatest: false }
		]);
	});

	it("shows a balance in favor when the total goes down, and pays it as a negative amount", async () => {
		const account = await setup();
		await payCurrent(account);
		await account.setTotal(340_000);

		expect((await account.summary()).payment).toEqual({
			status: "overpaid",
			paid: 350_000,
			pending: -10_000
		});
		expect(await payCurrent(account)).toMatchObject({
			amount: -10_000,
			versionNumber: 2
		});
		expect((await account.summary()).payment.status).toBe("paid");
	});

	it("covers a negative total, when the owner owes the contact", async () => {
		const account = await setup();
		await account.setTotal(-20_000);

		expect((await account.summary()).payment).toEqual({
			status: "unpaid",
			paid: 0,
			pending: -20_000
		});
		expect(await payCurrent(account)).toMatchObject({ amount: -20_000 });
		expect((await account.summary()).payment).toEqual({
			status: "paid",
			paid: -20_000,
			pending: 0
		});
	});

	it("does not count as money of the month", async () => {
		const account = await setup();
		const monthSummary = async () =>
			(
				await send(
					"get",
					monthPath(MONTH, "/summary"),
					account.authorization
				)
			).body as unknown;
		const before = await monthSummary();

		await payCurrent(account);

		expect(await monthSummary()).toEqual(before);
	});

	it("lists the payment state of each contact", async () => {
		const account = await setup();
		const ana = await createContact(account.userId, { name: "Ana" });
		await createAdjustment(account.periodId, ana.id, { amount: 1_000 });
		await payCurrent(account);
		await account.setTotal(358_000);

		const response = await send(
			"get",
			monthPath(MONTH, "/contact-summaries"),
			account.authorization
		);

		expect(response.body).toEqual([
			expect.objectContaining({
				total: 1_000,
				payment: { status: "unpaid", paid: 0, pending: 1_000 }
			}),
			expect.objectContaining({
				total: 358_000,
				payment: { status: "underpaid", paid: 350_000, pending: 8_000 }
			})
		]);
	});

	it("rejects a difference with what was paid that is out of range", async () => {
		const account = await setup();
		await account.setTotal(-Number.MAX_SAFE_INTEGER);
		await payCurrent(account);
		await account.setTotal(Number.MAX_SAFE_INTEGER);

		expectError(
			await send("get", account.path, account.authorization),
			422,
			"SUMMARY_OUT_OF_RANGE"
		);
		const [payment] = (await account.history()).payments;
		expect((await account.undo(payment.id)).status).toBe(204);
		expect((await account.summary()).payment.status).toBe("unpaid");
	});
});

describe("GET /api/v1/periods/:year/:month/contacts/:contactId/summary/history", () => {
	it("is empty until something is saved", async () => {
		const account = await setup();

		expect(await account.history()).toEqual({
			versions: [],
			emails: [],
			payments: []
		});
	});

	it("shows without a version the emails sent before versions existed", async () => {
		const account = await setup();
		await repositoryOf(LoggedEmail).insert({
			periodId: account.periodId,
			contactId: account.contact.id,
			recipient: EMAIL,
			copies: [],
			fingerprint: STALE_REVISION
		});

		expect((await account.history()).emails).toEqual([
			expect.objectContaining({ to: EMAIL, versionNumber: null })
		]);
		expect((await account.summary()).lastEmail).toMatchObject({
			version: null,
			hasChanged: true
		});
	});

	it("belongs to one contact and one month", async () => {
		const { userId, authorization } = await setupMonths(11, MONTH);
		const contact = await createContact(userId, { email: EMAIL });
		const other = await createContact(userId, { name: "Ana" });
		await send("post", `${summaryPath(contact.id)}/email`, authorization);

		for (const path of [summaryPath(other.id), summaryPath(contact.id, 11)])
			expect(
				(await send("get", `${path}/history`, authorization)).body
			).toEqual({ versions: [], emails: [], payments: [] });
	});
});

describe("GET /api/v1/periods/:year/:month/contacts/:contactId/summary/versions/:number", () => {
	it("answers the content as it was saved, without what the contact does not see", async () => {
		const { userId, authorization, months } = await setupMonths(MONTH);
		const contact = await createContact(userId, { email: EMAIL });
		const home = await createSection(months[0].id, {
			name: "Seccion secreta",
			shareValue: 50,
			defaultContactId: contact.id
		});
		const rent = await createTransaction(home.id, {
			amount: 950_000,
			notes: "Nota secreta"
		});
		const debts = await createSection(months[0].id, {
			type: "income",
			defaultContactId: contact.id
		});
		const series = await createSeries(userId, {
			kind: "installment",
			installmentTotal: 8
		});
		const debt = await createTransaction(debts.id, {
			description: "Ripley",
			date: "2026-12-05",
			amount: 35_000,
			seriesId: series.id,
			installmentNumber: 3
		});
		const item = await createTransactionItem(debt.id, {
			description: "Farmacia",
			date: "2026-12-03",
			amount: 35_000
		});
		const adjustment = await createAdjustment(months[0].id, contact.id);
		const path = summaryPath(contact.id);
		await send("post", `${path}/email`, authorization);
		await send("patch", `/contacts/${contact.id}`, authorization, {
			name: "Otra"
		});
		await send(
			"delete",
			monthPath(MONTH, `/transactions/${rent.id}`),
			authorization
		);

		const response = await send("get", `${path}/versions/1`, authorization);

		expect(response.status).toBe(200);
		expect(response.body).toEqual({
			number: 1,
			total: 600_000,
			createdAt: expect.any(String) as string,
			contactName: "Prici",
			shared: {
				lines: [
					{
						transactionId: rent.id,
						sectionType: "expense",
						description: "Arriendo",
						date: null,
						installment: null,
						amount: 475_000,
						items: []
					}
				],
				subtotal: 475_000
			},
			owed: {
				lines: [
					{
						transactionId: debt.id,
						sectionType: "income",
						description: "Ripley",
						date: "2026-12-05",
						installment: { number: 3, total: 8 },
						amount: 35_000,
						items: [
							{
								id: item.id,
								description: "Farmacia",
								date: "2026-12-03",
								amount: 35_000
							}
						]
					}
				],
				subtotal: 35_000
			},
			adjustments: {
				lines: [
					{
						id: adjustment.id,
						description: "Remanente Crédito",
						amount: 90_000
					}
				],
				subtotal: 90_000
			}
		});
		const [saved] = await repositoryOf(SummaryVersion).find();
		for (const secret of [EMAIL, "secreta", home.id])
			expect(JSON.stringify(saved.content)).not.toContain(secret);
	});

	it("rejects a number that does not exist or is not a number", async () => {
		const account = await setup();
		await account.email();

		for (const number of ["0", "-1", "2", "99999999999"])
			expectError(
				await send(
					"get",
					`${account.path}/versions/${number}`,
					account.authorization
				),
				404,
				"SUMMARY_VERSION_NOT_FOUND"
			);
		expectError(
			await send(
				"get",
				`${account.path}/versions/abc`,
				account.authorization
			),
			400,
			"BAD_REQUEST"
		);
	});
});

describe("POST /api/v1/periods/:year/:month/contacts/:contactId/summary/versions", () => {
	it("saves the current summary once and answers the same version again", async () => {
		const account = await setup();
		const { revision } = await account.summary();

		const first = await account.save(revision);
		const second = await account.save(revision);

		expect(first.status).toBe(201);
		expect(first.body).toEqual({ number: 1, total: 350_000, revision });
		expect(second.status).toBe(201);
		expect(second.body).toEqual(first.body);
		expect((await account.history()).emails).toEqual([]);
		expect(await repositoryOf(SummaryVersion).count()).toBe(1);
	});

	it("goes back to an earlier version, with its number, when the change is undone", async () => {
		const account = await setup();
		await account.email();
		await account.setTotal(358_000);
		await account.email();
		await account.setTotal(350_000);
		await account.email();

		const history = await account.history();
		expect(history.versions.map(({ number }) => number)).toEqual([2, 1]);
		expect(
			history.emails.map(({ versionNumber }) => versionNumber)
		).toEqual([1, 2, 1]);
	});

	it("rejects a revision that is not the current one, also a saved one", async () => {
		const account = await setup();
		await account.email();
		const { revision } = await account.summary();
		await account.setTotal(358_000);

		for (const stale of [revision, STALE_REVISION, "x"])
			expectError(await account.save(stale), 409, "SUMMARY_CHANGED");
		expect(await repositoryOf(SummaryVersion).count()).toBe(1);
	});
});

describe("POST /api/v1/periods/:year/:month/contacts/:contactId/summary/payments", () => {
	it("pays the version that was sent although the summary changed", async () => {
		const account = await setup();
		await account.email();
		const { revision } = await account.summary();
		await account.setTotal(358_000);

		const response = await account.pay(revision);

		expect(response.status).toBe(201);
		expect(response.body).toMatchObject({
			amount: 350_000,
			versionNumber: 1
		});
		expect((await account.summary()).payment).toEqual({
			status: "underpaid",
			paid: 350_000,
			pending: 8_000
		});
		expect(await repositoryOf(SummaryVersion).count()).toBe(1);
	});

	it("rejects a revision that is neither saved nor current", async () => {
		const account = await setup();
		const { revision } = await account.summary();
		await account.setTotal(358_000);

		expectError(await account.pay(revision), 409, "SUMMARY_CHANGED");
		expect(await repositoryOf(SummaryPayment).count()).toBe(0);
	});

	it("rejects a version with nothing left to pay, and saves nothing", async () => {
		const account = await setup();
		await account.setTotal(0);

		expectError(
			await account.pay((await account.summary()).revision),
			409,
			"SUMMARY_ALREADY_PAID"
		);
		expect(await repositoryOf(SummaryVersion).count()).toBe(0);

		await account.setTotal(350_000);
		await payCurrent(account);
		expectError(
			await account.pay((await account.summary()).revision),
			409,
			"SUMMARY_ALREADY_PAID"
		);
	});

	it("works in a closed month, without changing it, and with a deactivated contact without an email", async () => {
		const account = await setup(null);
		const closed = await send(
			"patch",
			monthPath(MONTH, "/close"),
			account.authorization
		);
		await send(
			"patch",
			`/contacts/${account.contact.id}/deactivate`,
			account.authorization
		);

		const payment = await payCurrent(account);
		expect((await account.summary()).payment.status).toBe("paid");
		expect((await account.undo(payment.id)).status).toBe(204);
		expect(
			(await account.save((await account.summary()).revision)).status
		).toBe(201);

		const month = await send(
			"get",
			monthPath(MONTH),
			account.authorization
		);
		expect(month.body).toEqual(closed.body);
	});

	it.each(["versions", "payments"])(
		"validates the body of %s",
		async resource => {
			const { path, authorization } = await setup();
			const post = (body: object) =>
				send("post", `${path}/${resource}`, authorization, body);

			for (const revision of [undefined, null, "", 5, ["x"]])
				expectValidationError(await post({ revision }), ["revision"]);
			expectUnknownFields(await post({ revision: "x", amount: 1 }), [
				"amount"
			]);
		}
	);
});

describe("DELETE /api/v1/periods/:year/:month/contacts/:contactId/summary/payments/:paymentId", () => {
	it("undoes only the latest, one by one", async () => {
		const account = await setup();
		const first = await payCurrent(account);
		await account.setTotal(358_000);
		const second = await payCurrent(account);

		expectError(await account.undo(first.id), 409, "PAYMENT_NOT_LATEST");
		const undone = await account.undo(second.id);
		expect(undone.status).toBe(204);
		expect(undone.body).toEqual({});
		expect((await account.summary()).payment.pending).toBe(8_000);
		expectError(await account.undo(second.id), 404, "PAYMENT_NOT_FOUND");

		expect((await account.undo(first.id)).status).toBe(204);
		expect((await account.summary()).payment.status).toBe("unpaid");
		const history = await account.history();
		expect(history.payments).toEqual([]);
		expect(history.versions).toHaveLength(2);
	});

	it("rejects a payment of another contact and an invalid id", async () => {
		const account = await setup();
		const payment = await payCurrent(account);
		const other = await createContact(account.userId, { name: "Ana" });

		expectError(
			await send(
				"delete",
				`${summaryPath(other.id)}/payments/${payment.id}`,
				account.authorization
			),
			404,
			"PAYMENT_NOT_FOUND"
		);
		expectError(await account.undo("abc"), 400, "BAD_REQUEST");
		expect(await repositoryOf(SummaryPayment).count()).toBe(1);
	});
});

describe("isolation of the history of a summary", () => {
	it("answers 401 without a session and 404 for what belongs to another user", async () => {
		const owner = await setup();
		const stranger = await setup();
		await owner.email();
		const payment = await payCurrent(owner);
		const { revision } = await owner.summary();
		const requests = [
			["get", "history", undefined],
			["get", "versions/1", undefined],
			["post", "versions", { revision }],
			["post", "payments", { revision }],
			["delete", `payments/${payment.id}`, undefined]
		] as const;

		for (const [method, path, body] of requests) {
			expectError(
				await send(method, `${owner.path}/${path}`, undefined, body),
				401
			);
			for (const contactId of [owner.contact.id, UNKNOWN_ID])
				expectError(
					await send(
						method,
						`${summaryPath(contactId)}/${path}`,
						stranger.authorization,
						body
					),
					404,
					"CONTACT_NOT_FOUND"
				);
			expectError(
				await send(
					method,
					`${summaryPath(owner.contact.id, 1)}/${path}`,
					owner.authorization,
					body
				),
				404,
				"PERIOD_NOT_FOUND"
			);
		}
		expectError(await stranger.undo(payment.id), 404, "PAYMENT_NOT_FOUND");
		expectError(
			await send(
				"get",
				`${stranger.path}/versions/1`,
				stranger.authorization
			),
			404,
			"SUMMARY_VERSION_NOT_FOUND"
		);
		expect(await repositoryOf(SummaryPayment).count()).toBe(1);
	});
});

describe("deleting what has a history", () => {
	async function expectNoHistory() {
		for (const entity of [SummaryVersion, SummaryPayment, LoggedEmail])
			expect(await repositoryOf<object>(entity).count()).toBe(0);
	}

	it("deletes the month with its versions, emails and payments", async () => {
		const account = await setup();
		await account.email();
		await payCurrent(account);

		const removal = await send(
			"delete",
			monthPath(MONTH),
			account.authorization
		);

		expect(removal.status).toBe(204);
		await expectNoHistory();
	});

	it("deletes the account", async () => {
		const account = await setup();
		await account.email();
		await payCurrent(account);

		await repositoryOf(User).delete({ id: account.userId });

		await expectNoHistory();
	});

	it("keeps a contact with payments until they are undone, and does not mind its versions", async () => {
		const account = await setup();
		await account.email();
		const payment = await payCurrent(account);
		await repositoryOf(Adjustment).clear();
		const contactPath = `/contacts/${account.contact.id}`;
		await send("patch", `${contactPath}/deactivate`, account.authorization);

		expectError(
			await send("delete", contactPath, account.authorization),
			409,
			"CONTACT_IN_USE"
		);
		expect((await account.history()).payments).toHaveLength(1);

		await account.undo(payment.id);
		const removal = await send(
			"delete",
			contactPath,
			account.authorization
		);
		expect(removal.status).toBe(204);
		await expectNoHistory();
	});
});

describe("simultaneous requests on the history of a summary", () => {
	const ATTEMPTS = 5;

	function repeat<Result>(act: () => Promise<Result>): Promise<Result[]> {
		return Promise.all(Array.from({ length: ATTEMPTS }, act));
	}

	it("registers one payment and rejects the others", async () => {
		const account = await setup();
		const { revision } = await account.summary();

		const responses = await repeat(() => account.pay(revision));

		expect(responses.map(({ status }) => status).sort()).toEqual([
			201,
			...Array<number>(ATTEMPTS - 1).fill(409)
		]);
		for (const response of responses.filter(({ status }) => status === 409))
			expectError(response, 409, "SUMMARY_ALREADY_PAID");
		expect(await repositoryOf(SummaryPayment).count()).toBe(1);
		expect(await repositoryOf(SummaryVersion).count()).toBe(1);
	});

	it("shares one version between emails, saves and payments of the same summary", async () => {
		const account = await setup();
		const { revision } = await account.summary();

		await Promise.all([
			account.email(),
			account.email(),
			account.save(revision),
			account.pay(revision)
		]);

		const history = await account.history();
		expect(history.versions).toHaveLength(1);
		expect(
			history.emails.map(({ versionNumber }) => versionNumber)
		).toEqual([1, 1]);
		expect(history.payments).toHaveLength(1);
	});

	it("numbers in a row the versions saved while the summary changes", async () => {
		const account = await setup();

		await Promise.all([
			account.email(),
			account.setTotal(1_000).then(() => account.email()),
			account.setTotal(2_000).then(() => account.email())
		]);

		const { versions, emails } = await account.history();
		expect(emails).toHaveLength(3);
		expect(versions.map(({ number }) => number)).toEqual(
			versions.map((_, index) => versions.length - index)
		);
	});

	it("undoes a payment once", async () => {
		const account = await setup();
		const { id } = await payCurrent(account);

		const responses = await repeat(() => account.undo(id));

		expect(responses.map(({ status }) => status).sort()).toEqual([
			204,
			...Array<number>(ATTEMPTS - 1).fill(404)
		]);
	});

	it("survives paying while the month is deleted", async () => {
		const account = await setup();
		const { revision } = await account.summary();

		const [removal, ...payments] = await Promise.all([
			send("delete", monthPath(MONTH), account.authorization),
			account.pay(revision),
			account.email().catch(() => undefined),
			account.pay(revision)
		]);

		expect(removal.status).toBe(204);
		for (const payment of payments)
			if (payment) expect([201, 404, 409]).toContain(payment.status);
		expect(await repositoryOf(SummaryPayment).count()).toBe(0);
		expect(await repositoryOf(SummaryVersion).count()).toBe(0);
	});

	it("either pays or deletes the contact, never both", async () => {
		const account = await setup();
		await repositoryOf(Adjustment).clear();
		await account.setTotal(0);
		const contactPath = `/contacts/${account.contact.id}`;
		await account.email();
		const [version] = await repositoryOf(SummaryVersion).find();
		await repositoryOf(SummaryVersion).update(version.id, { total: 500 });
		await send("patch", `${contactPath}/deactivate`, account.authorization);

		const [removal, payment] = await Promise.all([
			send("delete", contactPath, account.authorization),
			account.pay(version.fingerprint)
		]);

		expect([
			[204, 404],
			[409, 201]
		]).toContainEqual([removal.status, payment.status]);
		expect(await repositoryOf(SummaryPayment).count()).toBe(
			payment.status === 201 ? 1 : 0
		);
	});

	it("survives paying while the account is deleted", async () => {
		const account = await setup();
		const { revision } = await account.summary();

		const [payment] = await Promise.all([
			account.pay(revision),
			repositoryOf(User).delete({ id: account.userId })
		]);

		expect([201, 401, 404]).toContain(payment.status);
		expect(await repositoryOf(SummaryPayment).count()).toBe(0);
	});
});
