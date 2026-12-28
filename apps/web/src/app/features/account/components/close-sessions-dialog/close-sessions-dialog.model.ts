import { type SessionScope } from "../../../../core/models";

export interface CloseSessionsData {
	scope: SessionScope;
}

export interface CloseSessionsResult {
	changed: boolean;
}
