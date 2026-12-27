import type { Request } from "express";

import { REFRESH_TOKEN_COOKIE } from "../auth.constants";

export function readRefreshTokenCookie(request: Request): string | undefined {
	const cookies = request.cookies as Record<string, unknown> | undefined;
	const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE];

	return typeof refreshToken === "string" && refreshToken !== ""
		? refreshToken
		: undefined;
}
