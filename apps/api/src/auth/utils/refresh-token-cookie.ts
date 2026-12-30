import type { Request, Response } from "express";

import {
	REFRESH_TOKEN_COOKIE,
	REFRESH_TOKEN_COOKIE_OPTIONS
} from "../auth.constants";

export function readRefreshTokenCookie(request: Request): string | undefined {
	const cookies = request.cookies as Record<string, unknown> | undefined;
	const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE];

	return typeof refreshToken === "string" && refreshToken !== ""
		? refreshToken
		: undefined;
}

export function clearRefreshTokenCookie(response: Response): void {
	response.clearCookie(REFRESH_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE_OPTIONS);
}
