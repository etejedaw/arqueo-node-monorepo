import { IsBoolean, IsIn, IsNotEmpty } from "class-validator";

export class PaySectionTransactionsDto {
	@IsIn([true]) @IsBoolean() @IsNotEmpty() readonly paid: true;
}
