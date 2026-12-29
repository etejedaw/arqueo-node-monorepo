import { type SectionCard } from "../../month-view.model";
import { type SectionCardAction } from "../section-card/section-card.model";
import { type RowMove } from "../section-rows/section-rows.model";

export interface LedgerSectionMove {
	sectionId: string;
	toIndex: number;
}

export interface LedgerRowMove extends RowMove {
	sectionId: string;
}

export interface LedgerSectionAction {
	card: SectionCard;
	action: SectionCardAction;
}
