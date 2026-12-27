import { IsBoolean, IsOptional } from "class-validator";

import { ToBoolean } from "../decorators/to-boolean.decorator";

export class DeleteSectionDto {
	@ToBoolean()
	@IsBoolean()
	@IsOptional()
	readonly withTransactions?: boolean;
}
