import type { SectionRowView } from "./section-row-view.interface";

export interface SectionChange {
	before: SectionRowView | null;
	after: SectionRowView | null;
}
