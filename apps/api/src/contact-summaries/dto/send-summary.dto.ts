import { ArrayMaxSize, IsArray, IsEmail, IsOptional } from "class-validator";

import { MAX_COPIES } from "../contact-summaries.constants";

export class SendSummaryDto {
	@IsEmail({}, { each: true })
	@ArrayMaxSize(MAX_COPIES)
	@IsArray()
	@IsOptional()
	readonly cc?: string[] | null;
}
