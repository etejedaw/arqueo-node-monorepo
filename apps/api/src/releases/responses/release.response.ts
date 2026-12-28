import { Expose } from "class-transformer";

export class ReleaseResponse {
	@Expose() readonly date: string;
	@Expose() readonly tag: string;
	@Expose() readonly title: string;
	@Expose() readonly icon: string;
	@Expose() readonly pitch: string;
	@Expose() readonly highlights: string[];
}
