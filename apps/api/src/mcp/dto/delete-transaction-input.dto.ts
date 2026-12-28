import { IntersectionType } from "@nestjs/mapped-types";

import { SeriesScopeDto } from "../../transactions/dto/series-scope.dto";
import { TransactionTargetInputDto } from "./transaction-target-input.dto";

export class DeleteTransactionInputDto extends IntersectionType(
	TransactionTargetInputDto,
	SeriesScopeDto
) {}
