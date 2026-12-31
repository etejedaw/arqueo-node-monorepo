import type { SummaryLine } from "../interfaces/summary-line.interface";

export type SavedSummaryLine = Omit<SummaryLine, "sectionId" | "sectionName">;
