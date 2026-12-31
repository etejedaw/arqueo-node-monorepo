import {
	type ContactSummary,
	type SummaryHistory,
	type SummaryHistoryVersion
} from "../../core/models";
import { paymentChoices } from "./payment-choices";
import {
	historyFixture,
	lastEmailFixture,
	summaryFixture
} from "./testing/contact-summary-fixtures";

function version(number: number, total: number): SummaryHistoryVersion {
	return {
		number,
		total,
		revision: `rev-${number}`,
		createdAt: `2026-12-0${number}T15:00:00.000Z`
	};
}

function email(id: string, versionNumber: number, sentAt: string) {
	return { id, sentAt, to: "prici@example.com", cc: [], versionNumber };
}

function payment(versionNumber: number, amount: number, isLatest = true) {
	return {
		id: `p-${versionNumber}`,
		paidAt: "2026-12-20T15:00:00.000Z",
		amount,
		versionNumber,
		isLatest
	};
}

describe("paymentChoices", () => {
	const sentFirst = lastEmailFixture({
		hasChanged: true,
		version: { number: 1, total: 800000, revision: "rev-1" }
	});

	function choices(
		extra: Partial<ContactSummary> = {},
		history: SummaryHistory | null = historyFixture()
	) {
		return paymentChoices(summaryFixture(extra), history);
	}

	function revisions(...args: Parameters<typeof choices>) {
		return choices(...args).map(({ revision }) => revision);
	}

	it("offers only the current summary when nothing was saved", () => {
		expect(revisions({ lastEmail: lastEmailFixture() })).toEqual([
			"rev-current"
		]);
	});

	it("offers every saved version, sent or not, and the current one last", () => {
		const history = historyFixture({
			versions: [version(2, 805000), version(1, 800000)],
			emails: [
				email("e-2", 1, "2026-12-05T15:00:00.000Z"),
				email("e-1", 1, "2026-12-01T15:00:00.000Z")
			]
		});

		expect(choices({ lastEmail: sentFirst }, history)).toEqual([
			{
				revision: "rev-2",
				total: 805000,
				isCurrent: false,
				isLastSent: false,
				version: {
					number: 2,
					wasSent: false,
					moment: "2026-12-02T15:00:00.000Z"
				}
			},
			{
				revision: "rev-1",
				total: 800000,
				isCurrent: false,
				isLastSent: true,
				version: {
					number: 1,
					wasSent: true,
					moment: "2026-12-05T15:00:00.000Z"
				}
			},
			{
				revision: "rev-current",
				total: 810000,
				isCurrent: true,
				isLastSent: false,
				version: null
			}
		]);
	});

	it("does not repeat the current summary when it is already saved", () => {
		const saved = { ...version(1, 810000), revision: "rev-current" };
		const [only, ...others] = choices(
			{
				lastEmail: lastEmailFixture({
					version: {
						number: 1,
						total: 810000,
						revision: "rev-current"
					}
				})
			},
			historyFixture({ versions: [saved] })
		);

		expect(others).toEqual([]);
		expect(only).toMatchObject({
			isCurrent: true,
			isLastSent: true,
			version: { number: 1 }
		});
	});

	it("leaves out the paid versions and the ones before them", () => {
		expect(
			revisions(
				{
					payment: {
						status: "underpaid",
						paid: 800000,
						pending: 10000
					}
				},
				historyFixture({
					versions: [
						version(4, 805000),
						version(3, 800000),
						version(2, 790000),
						version(1, 780000)
					],
					payments: [payment(1, 20000), payment(3, 780000, false)]
				})
			)
		).toEqual(["rev-4", "rev-current"]);
	});

	it("leaves out a version whose total is already covered", () => {
		expect(
			revisions(
				{
					lastEmail: lastEmailFixture({
						version: { number: 2, total: 800000, revision: "rev-2" }
					}),
					payment: {
						status: "underpaid",
						paid: 800000,
						pending: 10000
					}
				},
				historyFixture({
					versions: [version(2, 800000), version(1, 800000)],
					payments: [payment(1, 800000)]
				})
			)
		).toEqual(["rev-current"]);
	});

	it("uses the last version sent when the history could not be loaded", () => {
		expect(revisions({ lastEmail: sentFirst }, null)).toEqual([
			"rev-1",
			"rev-current"
		]);
	});

	it("offers nothing when it is already paid", () => {
		expect(
			revisions(
				{ payment: { status: "paid", paid: 810000, pending: 0 } },
				historyFixture({ versions: [version(1, 800000)] })
			)
		).toEqual([]);
	});

	it("does not offer a current summary with nothing to pay", () => {
		const nothingPending = {
			total: 0,
			payment: { status: "unpaid" as const, paid: 0, pending: 0 }
		};
		expect(revisions(nothingPending)).toEqual([]);
		expect(
			revisions(
				nothingPending,
				historyFixture({ versions: [version(1, 800000)] })
			)
		).toEqual(["rev-1"]);
	});
});
