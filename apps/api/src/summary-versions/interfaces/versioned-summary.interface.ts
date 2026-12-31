import type { SummaryContent } from "./summary-content.interface";

export interface VersionedSummary extends SummaryContent {
	fingerprint: string;
	total: number;
}
