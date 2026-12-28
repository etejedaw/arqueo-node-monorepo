import { type Section } from "../../core/models";

export type SectionRef = Pick<Section, "type" | "code">;

export interface SectionFolding {
	isCollapsed: (section: SectionRef) => boolean;
	toggle: (section: SectionRef) => void;
}
