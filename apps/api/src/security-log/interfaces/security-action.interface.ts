import type { ClientOrigin } from "../../common/client-origin/client-origin.interface";
import type { ChangedField } from "../types/changed-field.type";
import type { SecurityEventType } from "../types/security-event-type.type";
import type { ConnectedApp } from "./connected-app.interface";

export interface SecurityAction {
	type: SecurityEventType;
	userId: string | null;
	actorId: string | null;
	origin: ClientOrigin;
	changedFields?: ChangedField[];
	app?: ConnectedApp;
}
