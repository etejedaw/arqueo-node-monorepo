import type { ActivityEvent } from "./activity-event.interface";
import type { Person } from "./person.interface";

export interface AuditedEvent extends ActivityEvent {
	email: string | null;
	account: Person | null;
	accountDeleted: boolean;
	actor: Person | null;
	actorDeleted: boolean;
}
