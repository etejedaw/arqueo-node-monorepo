import { IsArray, IsUUID } from "class-validator";

export class ReorderSectionsDto {
	@IsUUID(undefined, { each: true })
	@IsArray()
	readonly sectionIds: string[];
}
