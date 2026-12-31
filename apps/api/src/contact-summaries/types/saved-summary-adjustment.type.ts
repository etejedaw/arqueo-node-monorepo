import type { SummaryAdjustment } from "../interfaces/summary-adjustment.interface";

export type SavedSummaryAdjustment = Pick<
	SummaryAdjustment,
	"id" | "description" | "amount"
>;
