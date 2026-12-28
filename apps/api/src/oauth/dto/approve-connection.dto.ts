import { IsBoolean, IsNotEmpty } from "class-validator";

export class ApproveConnectionDto {
	@IsBoolean() @IsNotEmpty() readonly allowWrite: boolean;
}
