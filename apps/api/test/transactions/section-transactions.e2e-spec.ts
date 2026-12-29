import { setTimeout as sleep } from "node:timers/promises";

import type { Response } from "supertest";
import { DataSource, DeepPartial, QueryRunner } from "typeorm";

import { Section } from "../../src/sections/entities/section.entity";
import { Transaction } from "../../src/transactions/entities/transaction.entity";
import { User } from "../../src/users/entities/user.entity";
import { api, testApp, useTestApp } from "../helpers/app.helper";
import {
	bearer,
	createUserWithSession,
	signAccessToken
} from "../helpers/auth.helper";
import {
	createPeriod,
	createSection,
	createSeries,
	createTransaction,
	createTransactionItem,
	transactionById,
	usersRepository
} from "../helpers/factories.helper";
import {
	detailsOf,
	expectError,
	expectUnknownFields,
	expectValidationError
} from "../helpers/http.helper";

const YEAR = 2026;
const MONTH = 9;
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const PAID_AT = new Date("2026-08-20T15:30:00.000Z");
const CLOCK_TOLERANCE_MS = 10_000;
const LOCK_WAIT_POLL_MS = 10;
const LOCK_WAIT_LIMIT_MS = 3000;
const PAY = { paid: true };

useTestApp();

describe("PATCH /api/v1/periods/:year/:month/sections/:id/transactions", () => {
	describe("paying", () => {
		it("pays every unpaid row with the same recent paidAt and answers 204 without a body", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 3);

			const response = await paySection(authorization, section.id);

			expectNoContent(response);
			const stored = await storedRows(rows);
			expect(stored.map(({ paid }) => paid)).toEqual([true, true, true]);
			expect(paidTimesOf(stored).size).toBe(1);
			expectRecent(stored[0].paidAt);
		});

		it("keeps the paidAt of the rows that were already paid", async () => {
			const { authorization, section } = await setupSection();
			const paid = await createPaidRow(section.id);
			const unpaid = await createTransaction(section.id);
			const before = await rowAsStored(paid);

			expectNoContent(await paySection(authorization, section.id));

			expect(await rowAsStored(paid)).toEqual(before);
			expectRecent((await transactionById(unpaid.id))?.paidAt);
		});

		it("changes only the payment of a row with items, notes and a share", async () => {
			const { authorization, section } = await setupSection();
			const row = await createTransaction(section.id, {
				amount: 45_990,
				notes: "Con boleta",
				shareType: "fixed",
				shareValue: 10_000,
				sortOrder: 4
			});
			await createTransactionItem(row.id);
			const before = await rowAsStored(row);

			expectNoContent(await paySection(authorization, section.id));

			const after = await rowAsStored(row);
			expect(after.paid).toBe(true);
			expectRecent(after.paidAt);
			expect(after).toEqual(
				Object.assign(before, {
					paid: true,
					paidAt: after.paidAt,
					updatedAt: after.updatedAt
				})
			);
		});

		it("lists the rows as paid afterwards", async () => {
			const { authorization, section } = await setupSection();
			await createRows(section.id, 2);

			expectNoContent(await paySection(authorization, section.id));

			const listed = await api()
				.get(`/api/v1/periods/${YEAR}/${MONTH}/transactions`)
				.set("Authorization", authorization);
			expect(listed.body).toEqual([
				expect.objectContaining({
					paid: true,
					paidAt: expect.any(String) as string
				}),
				expect.objectContaining({
					paid: true,
					paidAt: expect.any(String) as string
				})
			]);
		});

		it("answers 204 for a section without rows", async () => {
			const { authorization, section } = await setupSection();

			expectNoContent(await paySection(authorization, section.id));
		});

		it("changes nothing when every row is already paid", async () => {
			const { authorization, section } = await setupSection();
			const row = await createPaidRow(section.id);
			const before = await rowAsStored(row);

			expectNoContent(await paySection(authorization, section.id));

			expect(await rowAsStored(row)).toEqual(before);
		});

		it("pays the rows of a section that is paid automatically, like the PATCH of one row", async () => {
			const { authorization, section } = await setupSection({
				autoPaid: true
			});
			const [single, other] = await createRows(section.id, 2);

			const one = await patchRow(authorization, single.id, PAY);
			const all = await paySection(authorization, section.id);

			expect(one.status).toBe(200);
			expectNoContent(all);
			expectRecent((await transactionById(other.id))?.paidAt);
		});

		it("does not touch the other sections of the month", async () => {
			const { authorization, periodId, section } = await setupSection();
			await createTransaction(section.id);
			const row = await createTransaction(
				(await createSection(periodId)).id
			);
			const before = await rowAsStored(row);

			expectNoContent(await paySection(authorization, section.id));

			expect(await rowAsStored(row)).toEqual(before);
		});

		it("does not touch the rows of the same series in other months", async () => {
			const { user, authorization, section } = await setupSection({
				code: "hogar"
			});
			const series = await createSeries(user.id);
			const row = await createTransaction(section.id, {
				seriesId: series.id
			});
			const nextPeriod = await createPeriod(user.id, YEAR, MONTH + 1);
			const nextSection = await createSection(nextPeriod.id, {
				code: "hogar"
			});
			const next = await createTransaction(nextSection.id, {
				seriesId: series.id
			});
			const before = await rowAsStored(next);

			expectNoContent(await paySection(authorization, section.id));

			expect((await rowAsStored(row)).paid).toBe(true);
			expect((await rowAsStored(row)).seriesId).toBe(series.id);
			expect(await rowAsStored(next)).toEqual(before);
		});
	});

	describe("income sections", () => {
		it.each([0, 2])(
			"answers 422 for an income section with %p rows and changes nothing",
			async count => {
				const { authorization, section } = await setupSection({
					type: "income"
				});
				const rows = await createRows(section.id, count);

				const response = await paySection(authorization, section.id);

				expectValidationError(response, ["paid"]);
				expect(detailsOf(response)).toEqual([
					{
						field: "paid",
						messages: ["Can only be set on an expense"]
					}
				]);
				await expectUnpaid(rows);
			}
		);
	});

	describe("invalid bodies", () => {
		it.each([
			[{}, "Is required"],
			[{ paid: null }, "Is required"],
			[{ paid: "" }, "Is required"],
			[{ paid: false }, "Is not a valid option"],
			[{ paid: "true" }, "Must be true or false"],
			[{ paid: 1 }, "Must be true or false"],
			[{ paid: [true] }, "Must be true or false"],
			[{ paid: {} }, "Must be true or false"]
		])("answers 422 for %j and changes nothing", async (body, message) => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 1);
			const paid = await createPaidRow(section.id);

			const response = await paySection(authorization, section.id, body);

			expectValidationError(response, ["paid"]);
			expect(detailsOf(response)).toEqual([
				{ field: "paid", messages: [message] }
			]);
			await expectUnpaid(rows);
			expect((await rowAsStored(paid)).paidAt).toEqual(PAID_AT);
		});

		it("answers 422 for fields that are not part of the body", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 1);

			const response = await paySection(authorization, section.id, {
				...PAY,
				paidAt: PAID_AT.toISOString(),
				amount: 1
			});

			expectUnknownFields(response, ["paidAt", "amount"]);
			await expectUnpaid(rows);
		});

		it("answers 422 for a request without a body", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 1);

			const response = await api()
				.patch(sectionTransactionsPath(section.id))
				.set("Authorization", authorization);

			expectValidationError(response, ["paid"]);
			await expectUnpaid(rows);
		});

		it("answers 400 for a body that is not valid JSON", async () => {
			const { authorization, section } = await setupSection();

			const response = await api()
				.patch(sectionTransactionsPath(section.id))
				.set("Authorization", authorization)
				.set("Content-Type", "application/json")
				.send('{"paid": tru');

			expectError(response, 400, "BAD_REQUEST");
		});

		it("answers 415 for a plain text body", async () => {
			const { authorization, section } = await setupSection();

			const response = await api()
				.patch(sectionTransactionsPath(section.id))
				.set("Authorization", authorization)
				.set("Content-Type", "text/plain")
				.send("paid");

			expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE");
		});
	});

	describe("session and roles", () => {
		it.each([
			["without a token", () => Promise.resolve(undefined)],
			[
				"with a garbage token",
				() => Promise.resolve("Bearer esto.no.es-un-jwt")
			],
			[
				"with a token of a user that never existed",
				async () => bearer(await signAccessToken(UNKNOWN_ID))
			]
		])(
			"answers 401 %s and changes nothing",
			async (_label, authorizationOf) => {
				const { section } = await setupSection();
				const rows = await createRows(section.id, 1);

				const authorization = await authorizationOf();
				const request = api().patch(
					sectionTransactionsPath(section.id)
				);
				if (authorization) request.set("Authorization", authorization);
				const response = await request.send(PAY);

				expectError(response, 401, "UNAUTHORIZED");
				await expectUnpaid(rows);
			}
		);

		it("answers 401 to a user deactivated meanwhile and changes nothing", async () => {
			const { user, authorization, section } = await setupSection();
			const rows = await createRows(section.id, 1);
			await usersRepository().softDelete(user.id);

			const response = await paySection(authorization, section.id);

			expectError(response, 401, "UNAUTHORIZED");
			await expectUnpaid(rows);
		});

		it("lets an admin pay their own section", async () => {
			const { authorization, section } = await setupSection(
				{},
				{ isAdmin: true }
			);
			const [row] = await createRows(section.id, 1);

			expectNoContent(await paySection(authorization, section.id));

			expect((await rowAsStored(row)).paid).toBe(true);
		});
	});

	describe("lookup", () => {
		it.each([false, true])(
			"answers 404 for a section of another user in the same month and changes nothing (admin: %p)",
			async isAdmin => {
				const { authorization } = await setupSection({}, { isAdmin });
				const other = await setupSection();
				const rows = await createRows(other.section.id, 1);

				const response = await paySection(
					authorization,
					other.section.id
				);

				expectError(response, 404, "SECTION_NOT_FOUND");
				await expectUnpaid(rows);
			}
		);

		it("answers 404 for an income section of another user, without revealing it", async () => {
			const { authorization } = await setupSection();
			const other = await setupSection({ type: "income" });

			const response = await paySection(authorization, other.section.id);

			expectError(response, 404, "SECTION_NOT_FOUND");
		});

		it("answers 404 for a section of another month of the user and changes nothing", async () => {
			const { user, authorization } = await setupSection();
			const otherPeriod = await createPeriod(user.id, YEAR, MONTH + 1);
			const otherSection = await createSection(otherPeriod.id);
			const rows = await createRows(otherSection.id, 1);

			const response = await paySection(authorization, otherSection.id);

			expectError(response, 404, "SECTION_NOT_FOUND");
			await expectUnpaid(rows);
		});

		it("answers 404 for an unknown section", async () => {
			const { authorization } = await setupSection();

			const response = await paySection(authorization, UNKNOWN_ID);

			expectError(response, 404, "SECTION_NOT_FOUND");
		});

		it("answers 404 for a month that does not exist", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 1);

			const response = await paySection(
				authorization,
				section.id,
				PAY,
				YEAR,
				MONTH + 1
			);

			expectError(response, 404, "PERIOD_NOT_FOUND");
			await expectUnpaid(rows);
		});

		it.each(["abc", "123", "null"])(
			"answers 400 for the section id %p",
			async id => {
				const { authorization } = await setupSection();

				expectError(
					await paySection(authorization, id),
					400,
					"BAD_REQUEST"
				);
			}
		);

		it.each([
			[YEAR, "0", "INVALID_PERIOD"],
			[YEAR, "13", "INVALID_PERIOD"],
			[YEAR, "abc", "BAD_REQUEST"],
			["1999", MONTH, "INVALID_PERIOD"],
			["2101", MONTH, "INVALID_PERIOD"],
			["9e3", MONTH, "BAD_REQUEST"]
		])("answers 400 for the month %p/%p", async (year, month, code) => {
			const { authorization, section } = await setupSection();

			const response = await paySection(
				authorization,
				section.id,
				PAY,
				year,
				month
			);

			expectError(response, 400, code);
		});
	});

	describe("repeated and parallel requests", () => {
		it("keeps the first paidAt when it is sent again", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 2);
			expectNoContent(await paySection(authorization, section.id));
			const first = await storedRows(rows);

			expectNoContent(await paySection(authorization, section.id));

			expect(await storedRows(rows)).toEqual(first);
		});

		it("pays only what is missing when a row is added or unpaid between two requests", async () => {
			const { authorization, section } = await setupSection();
			const [kept, unpaid] = await createRows(section.id, 2);
			expectNoContent(await paySection(authorization, section.id));
			const before = await rowAsStored(kept);
			const undone = await patchRow(authorization, unpaid.id, {
				paid: false
			});
			expect(undone.status).toBe(200);
			const added = await createTransaction(section.id);

			expectNoContent(await paySection(authorization, section.id));

			expect(await rowAsStored(kept)).toEqual(before);
			const again = await storedRows([unpaid, added]);
			expect(again.map(({ paid }) => paid)).toEqual([true, true]);
			expect(paidTimesOf(again).size).toBe(1);
		});

		it("leaves one paidAt for all the rows when several requests race", async () => {
			const { authorization, section } = await setupSection();
			const rows = await createRows(section.id, 10);

			const responses = await Promise.all(
				Array.from({ length: 4 }, () =>
					paySection(authorization, section.id)
				)
			);

			responses.forEach(expectNoContent);
			const stored = await storedRows(rows);
			expect(stored.every(({ paid }) => paid)).toBe(true);
			expect(paidTimesOf(stored).size).toBe(1);
		});

		it("keeps the paidAt of a row that another request was paying", async () => {
			const { authorization, section } = await setupSection();
			const [racing, other] = await createRows(section.id, 2);
			const otherTab = await holdChange(
				"UPDATE transactions SET paid = true, paid_at = $2 WHERE id = $1",
				[racing.id, PAID_AT]
			);

			const paying = paySection(authorization, section.id);
			const wasWaiting = await waitForLockWaiter();
			await commit(otherTab);
			const response = await paying;

			expect(wasWaiting).toBe(true);
			expectNoContent(response);
			expect((await rowAsStored(racing)).paidAt).toEqual(PAID_AT);
			expectRecent((await rowAsStored(other)).paidAt);
		});

		it("does not pay a row that another request was moving to an income section", async () => {
			const { authorization, periodId, section } = await setupSection();
			const income = await createSection(periodId, { type: "income" });
			const [moving, other] = await createRows(section.id, 2);
			const otherTab = await holdChange(
				"UPDATE transactions SET section_id = $2 WHERE id = $1",
				[moving.id, income.id]
			);

			const paying = paySection(authorization, section.id);
			const wasWaiting = await waitForLockWaiter();
			await commit(otherTab);
			const response = await paying;

			expect(wasWaiting).toBe(true);
			expectNoContent(response);
			expect(await rowAsStored(moving)).toMatchObject({
				sectionId: income.id,
				paid: false,
				paidAt: null
			});
			expect((await rowAsStored(other)).paid).toBe(true);
		});

		it("answers 404 when the section was being deleted", async () => {
			const { authorization, section } = await setupSection();
			const [row] = await createRows(section.id, 1);
			const otherTab = await holdChange(
				"DELETE FROM sections WHERE id = $1",
				[section.id]
			);

			const paying = paySection(authorization, section.id);
			const wasWaiting = await waitForLockWaiter();
			await commit(otherTab);
			const response = await paying;

			expect(wasWaiting).toBe(true);
			expectError(response, 404, "SECTION_NOT_FOUND");
			expect(await transactionById(row.id)).toBeNull();
		});

		it("never answers 500 nor leaves paidAt out of step when rows are edited, moved and deleted at once", async () => {
			const { authorization, periodId, section } = await setupSection();
			const income = await createSection(periodId, { type: "income" });
			const rows = await createRows(section.id, 6);
			const [renamed, unpaid, moved, deleted] = rows;

			const [paidAll, rename, unpay, move, remove, paidAgain] =
				await Promise.all([
					paySection(authorization, section.id),
					patchRow(authorization, renamed.id, {
						description: "Paralelo"
					}),
					patchRow(authorization, unpaid.id, { paid: false }),
					patchRow(authorization, moved.id, {
						sectionId: income.id
					}),
					api()
						.delete(rowPath(deleted.id))
						.set("Authorization", authorization),
					paySection(authorization, section.id)
				]);

			expectNoContent(paidAll);
			expectNoContent(paidAgain);
			expect([rename.status, unpay.status, move.status]).toEqual([
				200, 200, 200
			]);
			expect(remove.status).toBe(200);
			expect(await transactionById(deleted.id)).toBeNull();
			const stored = await storedRows(
				rows.filter(({ id }) => id !== deleted.id)
			);
			for (const { paid, paidAt } of stored)
				expect(paidAt !== null).toBe(paid);
			expect(await rowAsStored(renamed)).toMatchObject({
				description: "Paralelo",
				paid: true
			});
			expect(await rowAsStored(moved)).toMatchObject({
				sectionId: income.id,
				paid: false
			});
		});

		it.each([
			[
				"section",
				(id: string) => `/sections/${id}?withTransactions=true`
			],
			["month", () => ""]
		])(
			"never answers 500 when the %s is deleted at the same time",
			async (_label, pathOf) => {
				const { authorization, section } = await setupSection();
				const rows = await createRows(section.id, 5);

				const [paid, deleted] = await Promise.all([
					paySection(authorization, section.id),
					api()
						.delete(
							`/api/v1/periods/${YEAR}/${MONTH}${pathOf(section.id)}`
						)
						.set("Authorization", authorization)
				]);

				expect([204, 404]).toContain(paid.status);
				expect(deleted.status).toBe(204);
				for (const { id } of rows)
					expect(await transactionById(id)).toBeNull();
			}
		);

		it("never answers 500 when the user is deleted at the same time", async () => {
			const { user, authorization, section } = await setupSection();
			const series = await createSeries(user.id);
			const row = await createTransaction(section.id, {
				seriesId: series.id
			});

			const [paid] = await Promise.all([
				paySection(authorization, section.id),
				testApp()
					.get(DataSource)
					.getRepository(User)
					.delete({ id: user.id })
			]);

			expect([204, 401, 404]).toContain(paid.status);
			expect(await transactionById(row.id)).toBeNull();
		});
	});
});

describe("PUT /api/v1/periods/:year/:month/sections/:id/transactions/order", () => {
	async function setupOrder() {
		const context = await setupSection();
		const rows = [0, 1, 5].map(
			async sortOrder =>
				await createTransaction(context.section.id, { sortOrder })
		);
		const [rent, water, power] = await Promise.all(rows);
		const before: [string, number][] = [
			[rent.id, 0],
			[water.id, 1],
			[power.id, 5]
		];

		return { ...context, rent, water, power, before };
	}

	it("saves the whole order from zero and lists the rows in it", async () => {
		const { authorization, section, rent, water, power } =
			await setupOrder();

		expectNoContent(
			await putOrder(authorization, section.id, [
				power.id,
				rent.id,
				water.id
			])
		);

		expect(await orderOf(section.id)).toEqual([
			[power.id, 0],
			[rent.id, 1],
			[water.id, 2]
		]);
		const listed = await api()
			.get(`/api/v1/periods/${YEAR}/${MONTH}/transactions`)
			.set("Authorization", authorization);
		expect((listed.body as Transaction[]).map(({ id }) => id)).toEqual([
			power.id,
			rent.id,
			water.id
		]);
	});

	it("changes only the order of the rows", async () => {
		const { authorization, section } = await setupSection();
		const first = await createPaidRow(section.id);
		const second = await createTransaction(section.id, {
			notes: "Con boleta",
			shareType: "fixed",
			shareValue: 10_000,
			sortOrder: 4
		});
		await createTransactionItem(second.id);
		const before = await storedRows([first, second]);

		expectNoContent(
			await putOrder(authorization, section.id, [second.id, first.id])
		);

		const after = await storedRows([first, second]);
		expect(after).toEqual([
			Object.assign(before[0], {
				sortOrder: 1,
				updatedAt: after[0].updatedAt
			}),
			Object.assign(before[1], {
				sortOrder: 0,
				updatedAt: after[1].updatedAt
			})
		]);
	});

	it("accepts the same order twice and ids in uppercase", async () => {
		const { authorization, section, rent, water, power } =
			await setupOrder();
		const ids = [water.id, power.id, rent.id].map(id => id.toUpperCase());

		expectNoContent(await putOrder(authorization, section.id, ids));
		expectNoContent(await putOrder(authorization, section.id, ids));

		expect(await orderOf(section.id)).toEqual([
			[water.id, 0],
			[power.id, 1],
			[rent.id, 2]
		]);
	});

	it("accepts an empty order for a section without rows", async () => {
		const { authorization, section } = await setupSection();

		expectNoContent(await putOrder(authorization, section.id, []));
	});

	it("does not touch the other sections nor the same series in the next months", async () => {
		const { user, authorization, periodId, section } = await setupSection({
			code: "hogar"
		});
		const october = await createPeriod(user.id, YEAR, MONTH + 1);
		const next = await createSection(october.id, { code: "hogar" });
		const sibling = await createSection(periodId);
		await createRows(sibling.id, 2);
		const ids: string[] = [];
		for (const sortOrder of [3, 4]) {
			const { id: seriesId } = await createSeries(user.id);
			const row = await createTransaction(section.id, {
				seriesId,
				sortOrder
			});
			await createTransaction(next.id, { seriesId, sortOrder });
			ids.push(row.id);
		}
		const before = [await orderOf(sibling.id), await orderOf(next.id)];

		expectNoContent(
			await putOrder(authorization, section.id, ids.reverse())
		);

		expect([await orderOf(sibling.id), await orderOf(next.id)]).toEqual(
			before
		);
	});

	it.each(["missing", "repeated", "repeated extra", "unknown", "empty"])(
		"answers 409 for an order with rows %s and changes nothing",
		async kind => {
			const { authorization, section, rent, water, power, before } =
				await setupOrder();
			const orders: Record<string, string[]> = {
				missing: [power.id, water.id],
				repeated: [power.id, water.id, water.id],
				"repeated extra": [power.id, water.id, rent.id, water.id],
				unknown: [power.id, water.id, UNKNOWN_ID],
				empty: []
			};

			expectError(
				await putOrder(authorization, section.id, orders[kind]),
				409,
				"TRANSACTION_ORDER_OUTDATED"
			);
			expect(await orderOf(section.id)).toEqual(before);
		}
	);

	it("answers 409 for a row of another section or another user", async () => {
		const { authorization, periodId, section, rent, water, power, before } =
			await setupOrder();
		const other = await setupSection();
		const foreign = [
			await createTransaction((await createSection(periodId)).id),
			await createTransaction(other.section.id)
		];

		for (const { id } of foreign)
			for (const ids of [
				[rent.id, water.id, id],
				[rent.id, water.id, power.id, id]
			])
				expectError(
					await putOrder(authorization, section.id, ids),
					409,
					"TRANSACTION_ORDER_OUTDATED"
				);

		expect(await orderOf(section.id)).toEqual(before);
	});

	it.each([null, "abc", {}, 9, ["abc"], [null], [9], [[]]])(
		"answers 422 for transactionIds %j",
		async transactionIds => {
			const { authorization, section, before } = await setupOrder();

			expectValidationError(
				await sendOrder(authorization, section.id, { transactionIds }),
				["transactionIds"]
			);
			expect(await orderOf(section.id)).toEqual(before);
		}
	);

	it("answers 422 without transactionIds and for a field it does not know", async () => {
		const { authorization, section } = await setupSection();

		expectValidationError(await sendOrder(authorization, section.id, {}), [
			"transactionIds"
		]);
		expectUnknownFields(
			await sendOrder(authorization, section.id, {
				transactionIds: [],
				scope: "following"
			}),
			["scope"]
		);
	});

	it("answers 401 without a token and changes nothing", async () => {
		const { section, rent, water, power, before } = await setupOrder();

		expectError(
			await api()
				.put(`${sectionTransactionsPath(section.id)}/order`)
				.send({ transactionIds: [power.id, water.id, rent.id] }),
			401,
			"UNAUTHORIZED"
		);
		expect(await orderOf(section.id)).toEqual(before);
	});

	it("answers 404 for a section of another user, of another month or unknown", async () => {
		const { user, authorization } = await setupSection();
		const other = await setupOrder();
		const october = await createPeriod(user.id, YEAR, MONTH + 1);
		const next = await createSection(october.id);

		for (const id of [other.section.id, next.id, UNKNOWN_ID])
			expectError(
				await putOrder(authorization, id, []),
				404,
				"SECTION_NOT_FOUND"
			);
		expect(await orderOf(other.section.id)).toEqual(other.before);
	});

	it("answers 404 when the month does not exist", async () => {
		const { authorization, section } = await setupSection();

		expectError(
			await sendOrder(
				authorization,
				section.id,
				{ transactionIds: [] },
				MONTH + 1
			),
			404,
			"PERIOD_NOT_FOUND"
		);
	});

	it.each(["0", "13", "abc", "9.5"])(
		"answers 400 for the month %p",
		async month => {
			const { authorization, section } = await setupSection();

			expectError(
				await sendOrder(
					authorization,
					section.id,
					{ transactionIds: [] },
					month
				),
				400
			);
		}
	);

	it("answers 400 for a section id that is not a uuid", async () => {
		const { authorization } = await setupSection();

		expectError(
			await putOrder(authorization, "abc", []),
			400,
			"BAD_REQUEST"
		);
	});

	it("keeps one whole order when two arrive at once", async () => {
		const { authorization, section, rent, water, power } =
			await setupOrder();
		const orders = [
			[power.id, water.id, rent.id],
			[water.id, rent.id, power.id]
		];

		const responses = await Promise.all(
			orders.map(ids => putOrder(authorization, section.id, ids))
		);

		responses.forEach(expectNoContent);
		const saved = await orderOf(section.id);
		expect(saved.map(([, sortOrder]) => sortOrder)).toEqual([0, 1, 2]);
		expect(orders).toContainEqual(saved.map(([id]) => id));
	});

	it("answers 409 when a row was being added", async () => {
		const { authorization, periodId, section, rent, water, power, before } =
			await setupOrder();
		const otherTab = await holdChange(
			"SELECT id FROM periods WHERE id = $1 FOR SHARE",
			[periodId]
		);
		await otherTab.manager.insert(Transaction, {
			sectionId: section.id,
			description: "Gas",
			amount: 10_000,
			sortOrder: 6
		});

		const ordering = putOrder(authorization, section.id, [
			power.id,
			water.id,
			rent.id
		]);
		const wasWaiting = await waitForLockWaiter();
		await commit(otherTab);

		expectError(await ordering, 409, "TRANSACTION_ORDER_OUTDATED");
		expect(wasWaiting).toBe(true);
		expect((await orderOf(section.id)).slice(0, 3)).toEqual(before);
	});

	it("answers 409 when a row was being deleted", async () => {
		const { authorization, section, rent, water, power } =
			await setupOrder();
		const otherTab = await holdChange(
			"DELETE FROM transactions WHERE id = $1",
			[water.id]
		);

		const ordering = putOrder(authorization, section.id, [
			power.id,
			water.id,
			rent.id
		]);
		const wasWaiting = await waitForLockWaiter();
		await commit(otherTab);

		expectError(await ordering, 409, "TRANSACTION_ORDER_OUTDATED");
		expect(wasWaiting).toBe(true);
		expect(await orderOf(section.id)).toEqual([
			[rent.id, 0],
			[power.id, 5]
		]);
	});

	it("never answers 500 when rows are added, edited, moved, paid and deleted at once", async () => {
		const { authorization, periodId, section, rent, water, power } =
			await setupOrder();
		const other = await createSection(periodId);

		const [ordered, ...others] = await Promise.all([
			putOrder(authorization, section.id, [power.id, water.id, rent.id]),
			patchRow(authorization, rent.id, { amount: 1 }),
			patchRow(authorization, water.id, { sectionId: other.id }),
			paySection(authorization, section.id),
			api().delete(rowPath(power.id)).set("Authorization", authorization),
			api()
				.post(`/api/v1/periods/${YEAR}/${MONTH}/transactions`)
				.set("Authorization", authorization)
				.send({ sectionId: section.id, description: "Gas", amount: 1 })
		]);

		expect([204, 409]).toContain(ordered.status);
		expect(others.map(({ status }) => status)).toEqual([
			200, 200, 204, 200, 201
		]);
	});
});

async function sendOrder(
	authorization: string,
	sectionId: string,
	body: object,
	month: number | string = MONTH
): Promise<Response> {
	return await api()
		.put(`${sectionTransactionsPath(sectionId, YEAR, month)}/order`)
		.set("Authorization", authorization)
		.send(body);
}

async function putOrder(
	authorization: string,
	sectionId: string,
	transactionIds: string[]
): Promise<Response> {
	return await sendOrder(authorization, sectionId, { transactionIds });
}

async function orderOf(sectionId: string): Promise<[string, number][]> {
	const rows = await testApp()
		.get(DataSource)
		.getRepository(Transaction)
		.find({ where: { sectionId }, order: { sortOrder: "ASC" } });

	return rows.map(({ id, sortOrder }) => [id, sortOrder]);
}

function sectionTransactionsPath(
	sectionId: string,
	year: number | string = YEAR,
	month: number | string = MONTH
): string {
	return `/api/v1/periods/${year}/${month}/sections/${sectionId}/transactions`;
}

function rowPath(id: string): string {
	return `/api/v1/periods/${YEAR}/${MONTH}/transactions/${id}`;
}

async function paySection(
	authorization: string,
	sectionId: string,
	body: object = PAY,
	year: number | string = YEAR,
	month: number | string = MONTH
): Promise<Response> {
	return await api()
		.patch(sectionTransactionsPath(sectionId, year, month))
		.set("Authorization", authorization)
		.send(body);
}

async function patchRow(
	authorization: string,
	id: string,
	body: object
): Promise<Response> {
	return await api()
		.patch(rowPath(id))
		.set("Authorization", authorization)
		.send(body);
}

async function setupSection(
	sectionOverrides: DeepPartial<Section> = {},
	userOverrides: Partial<User> = {}
) {
	const { user, authorization } = await createUserWithSession(userOverrides);
	const { id: periodId } = await createPeriod(user.id, YEAR, MONTH);
	const section = await createSection(periodId, sectionOverrides);

	return { user, authorization, periodId, section };
}

async function createRows(
	sectionId: string,
	count: number
): Promise<Transaction[]> {
	const rows: Transaction[] = [];
	for (let index = 0; index < count; index++)
		rows.push(await createTransaction(sectionId, { sortOrder: index }));

	return rows;
}

async function createPaidRow(sectionId: string): Promise<Transaction> {
	return await createTransaction(sectionId, { paid: true, paidAt: PAID_AT });
}

async function rowAsStored({ id }: Transaction): Promise<Transaction> {
	const row = await transactionById(id);
	if (!row) throw new Error(`Transaction ${id} does not exist`);

	return row;
}

async function storedRows(rows: Transaction[]): Promise<Transaction[]> {
	return await Promise.all(rows.map(rowAsStored));
}

function paidTimesOf(rows: Transaction[]): Set<number | undefined> {
	return new Set(rows.map(({ paidAt }) => paidAt?.getTime()));
}

function expectNoContent(response: Response): void {
	expect(response.status).toBe(204);
	expect(response.text).toBe("");
}

async function expectUnpaid(rows: Transaction[]): Promise<void> {
	for (const row of await storedRows(rows))
		expect(row).toMatchObject({ paid: false, paidAt: null });
}

function expectRecent(paidAt: Date | null | undefined): void {
	expect(paidAt).toBeInstanceOf(Date);
	expect(Math.abs(Number(paidAt) - Date.now())).toBeLessThan(
		CLOCK_TOLERANCE_MS
	);
}

async function holdChange(
	sql: string,
	parameters: unknown[]
): Promise<QueryRunner> {
	const queryRunner = testApp().get(DataSource).createQueryRunner();
	await queryRunner.connect();
	await queryRunner.startTransaction();
	await queryRunner.query(sql, parameters);

	return queryRunner;
}

async function commit(queryRunner: QueryRunner): Promise<void> {
	await queryRunner.commitTransaction();
	await queryRunner.release();
}

async function waitForLockWaiter(): Promise<boolean> {
	const deadline = Date.now() + LOCK_WAIT_LIMIT_MS;
	while (Date.now() < deadline) {
		const [{ waiting }] = await testApp()
			.get(DataSource)
			.query<{ waiting: number }[]>(
				`SELECT count(*)::int AS waiting FROM pg_stat_activity
				WHERE datname = current_database() AND wait_event_type = 'Lock'`
			);
		if (waiting > 0) return true;
		await sleep(LOCK_WAIT_POLL_MS);
	}

	return false;
}
