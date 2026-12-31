import {
	type ContactSummary,
	type LastSummaryEmail,
	type SummaryHistory,
	type SummaryHistoryVersion
} from "../../core/models";
import { type PaymentChoice } from "./payment-choices.model";

export function paymentChoices(
	{ lastEmail, payment, revision, total }: ContactSummary,
	history: SummaryHistory | null
): PaymentChoice[] {
	if (payment.status === "paid") {
		return [];
	}
	const lastSentRevision = lastEmail?.version?.revision ?? null;
	const saved = history ? savedChoices(history) : lastSentChoice(lastEmail);
	const lastPaidNumber = Math.max(
		0,
		...(history?.payments ?? []).map(({ versionNumber }) => versionNumber)
	);

	const choices = saved
		.filter(
			choice =>
				choice.revision !== revision &&
				choice.version.number > lastPaidNumber &&
				choice.total !== payment.paid
		)
		.map(choice => ({
			...choice,
			isCurrent: false,
			isLastSent: choice.revision === lastSentRevision
		}));
	if (payment.pending === 0) {
		return choices;
	}
	return [
		...choices,
		{
			revision,
			total,
			isCurrent: true,
			isLastSent: revision === lastSentRevision,
			version:
				saved.find(choice => choice.revision === revision)?.version ??
				null
		}
	];
}

function savedChoices(history: SummaryHistory) {
	return history.versions.map(version => ({
		revision: version.revision,
		total: version.total,
		version: choiceVersion(version, history)
	}));
}

function choiceVersion(
	{ number, createdAt }: SummaryHistoryVersion,
	{ emails }: SummaryHistory
) {
	const latestEmail = emails.find(
		({ versionNumber }) => versionNumber === number
	);
	return {
		number,
		wasSent: latestEmail !== undefined,
		moment: latestEmail?.sentAt ?? createdAt
	};
}

function lastSentChoice(lastEmail: LastSummaryEmail | null) {
	if (!lastEmail?.version) {
		return [];
	}
	const { number, revision, total } = lastEmail.version;
	return [
		{
			revision,
			total,
			version: { number, wasSent: true, moment: lastEmail.sentAt }
		}
	];
}
