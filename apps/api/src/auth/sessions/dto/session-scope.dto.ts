import { IsIn } from "class-validator";

import type { SessionScope } from "../types/session-scope.type";
import { SESSION_SCOPES } from "../types/session-scope.type";

export class SessionScopeDto {
	@IsIn(SESSION_SCOPES) readonly scope: SessionScope;
}
