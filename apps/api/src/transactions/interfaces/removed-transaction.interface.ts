import type { Propagation } from "../series/interfaces/propagation.interface";

export interface RemovedTransaction {
	propagation: Propagation | null;
}
