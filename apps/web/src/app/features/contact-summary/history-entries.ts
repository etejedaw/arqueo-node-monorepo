import { type SummaryHistory } from "../../core/models";
import { type HistoryEntry } from "./history-entries.model";

export function historyEntries({
	versions,
	emails,
	payments
}: SummaryHistory): HistoryEntry[] {
	const paidVersions = new Set(
		payments.map(({ versionNumber }) => versionNumber)
	);
	const sentVersions = new Set(
		emails.map(({ versionNumber }) => versionNumber)
	);
	const entries: HistoryEntry[] = [
		...payments.map(payment => ({
			kind: "payment" as const,
			id: `payment-${payment.id}`,
			moment: payment.paidAt,
			versionNumber: payment.versionNumber,
			isVersionPaid: true,
			payment
		})),
		...emails.map(email => ({
			kind: "email" as const,
			id: `email-${email.id}`,
			moment: email.sentAt,
			versionNumber: email.versionNumber,
			isVersionPaid:
				email.versionNumber !== null &&
				paidVersions.has(email.versionNumber),
			email
		})),
		...versions
			.filter(
				({ number }) =>
					!paidVersions.has(number) && !sentVersions.has(number)
			)
			.map(({ number, createdAt }) => ({
				kind: "version" as const,
				id: `version-${number}`,
				moment: createdAt,
				versionNumber: number,
				isVersionPaid: false
			}))
	];
	return entries.sort(
		(one, other) => Date.parse(other.moment) - Date.parse(one.moment)
	);
}
