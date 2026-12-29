import { Expose } from "class-transformer";

export class CreditorResponse {
	@Expose() readonly id: string;
	@Expose() readonly name: string;
}
