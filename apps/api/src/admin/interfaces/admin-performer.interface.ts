import type { ClientOrigin } from "../../common/client-origin/client-origin.interface";

export interface AdminPerformer {
	adminId: string;
	origin: ClientOrigin;
}
