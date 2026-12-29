import { Expose } from "class-transformer";

export class PersonResponse {
	@Expose() readonly id: string;
	@Expose() readonly name: string;
	@Expose() readonly email: string;
}
