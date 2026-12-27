import type { Request } from "express";

import type { AuthUser } from "../../auth/interfaces/auth-user.interface";

export interface MaybeAuthenticatedRequest extends Request {
	user?: AuthUser;
}
