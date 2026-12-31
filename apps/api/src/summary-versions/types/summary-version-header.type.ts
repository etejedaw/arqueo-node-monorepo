import type { SummaryVersion } from "../entities/summary-version.entity";

export type SummaryVersionHeader = Pick<
	SummaryVersion,
	"id" | "number" | "fingerprint" | "total" | "createdAt"
>;
