import { IsArray, IsUUID } from "class-validator";

export class ReorderSectionTransactionsDto {
	@IsUUID(undefined, { each: true })
	@IsArray()
	readonly transactionIds: string[];
}
