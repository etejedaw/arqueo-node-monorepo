import { IsNotEmpty, IsString } from "class-validator";

export class SummaryRevisionDto {
	@IsString()
	@IsNotEmpty()
	readonly revision: string;
}
