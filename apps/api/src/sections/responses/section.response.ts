import { Expose } from "class-transformer";

import type { SectionType } from "../types/section-type.type";

export class SectionResponse {
	@Expose() readonly id: string;
	@Expose() readonly code: string;
	@Expose() readonly name: string;
	@Expose() readonly description: string | null;
	@Expose() readonly type: SectionType;
	@Expose() readonly sortOrder: number;
	@Expose() readonly countsInTotal: boolean;
	@Expose() readonly recurringByDefault: boolean;
	@Expose() readonly autoPaid: boolean;
	@Expose() readonly shareValue: number;
	@Expose() readonly defaultContactId: string | null;
	@Expose() readonly notifyContact: boolean;
}
