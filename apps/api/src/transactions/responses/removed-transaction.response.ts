import { Expose, Type } from "class-transformer";

import { PropagationResponse } from "./propagation.response";

export class RemovedTransactionResponse {
	@Expose()
	@Type(() => PropagationResponse)
	readonly propagation: PropagationResponse | null;
}
