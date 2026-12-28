import { IntersectionType } from "@nestjs/mapped-types";

import { ItemsInputDto } from "./items-input.dto";
import { TransactionTargetInputDto } from "./transaction-target-input.dto";

export class AddItemsInputDto extends IntersectionType(
	TransactionTargetInputDto,
	ItemsInputDto
) {}
