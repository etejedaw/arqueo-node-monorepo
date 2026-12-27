import type { Request } from "express";

export const REFRESH_TOKEN_COOKIE = "refresh_token";

export function readRefreshTokenCookie(request: Request): string | undefined {
	const cookies = request.cookies as Record<string, unknown> | undefined;
	const refreshToken = cookies?.[REFRESH_TOKEN_COOKIE];

	return typeof refreshToken === "string" && refreshToken !== ""
		? refreshToken
		: undefined;
}
