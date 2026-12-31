import { Expose } from "class-transformer";

export class RegisteredPaymentResponse {
	@Expose() readonly id: string;
	@Expose() readonly paidAt: Date;
	@Expose() readonly amount: number;
	@Expose() readonly versionNumber: number;
}
