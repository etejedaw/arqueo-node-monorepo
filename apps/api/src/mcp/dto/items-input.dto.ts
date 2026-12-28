import { Type } from "class-transformer";
import {
	ArrayMaxSize,
	ArrayMinSize,
	IsArray,
	IsInt,
	IsNotEmpty,
	IsOptional,
	Max,
	Min,
	ValidateNested
} from "class-validator";

import { CreateTransactionItemDto } from "../../transactions/dto/create-transaction-item.dto";
import { MAX_AMOUNT } from "../../transactions/transactions.constants";
import { MAX_ITEMS_PER_CALL } from "../mcp.constants";

export class ItemsInputDto {
	@Type(() => CreateTransactionItemDto)
	@ValidateNested({ each: true })
	@ArrayMaxSize(MAX_ITEMS_PER_CALL)
	@ArrayMinSize(1)
	@IsArray()
	@IsNotEmpty()
	readonly items: CreateTransactionItemDto[];

	@Max(MAX_AMOUNT)
	@Min(-MAX_AMOUNT)
	@IsInt()
	@IsOptional()
	readonly expectedTotal?: number;
}
