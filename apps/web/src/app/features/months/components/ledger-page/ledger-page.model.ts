import { type SectionCard } from "../../month-view.model";
import { type SectionCardAction } from "../section-card/section-card.model";

export interface LedgerSectionMove {
	sectionId: string;
	toIndex: number;
}

export interface LedgerSectionAction {
	card: SectionCard;
	action: SectionCardAction;
}
