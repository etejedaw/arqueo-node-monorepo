import { Expose } from "class-transformer";

export class UpdateResponse {
	@Expose() readonly installedVersion: string | null;
	@Expose() readonly availableVersion: string | null;
}
