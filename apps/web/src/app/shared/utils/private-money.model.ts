import { type SectionType } from "../../core/models";

export interface PrivateMoney {
	format(value: number): string;
	formatSigned(value: number, type: SectionType): string;
	formatSpoken(value: number): string;
}
