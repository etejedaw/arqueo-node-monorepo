import { Expose } from "class-transformer";

export class DoneResultResponse {
	@Expose() readonly done: true;
}
