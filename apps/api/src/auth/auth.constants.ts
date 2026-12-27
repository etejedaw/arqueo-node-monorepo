import type { CookieOptions } from "express";

export const DUMMY_PASSWORD_BYTES = 32;

export const MS_PER_SECOND = 1_000;

export const REFRESH_TOKEN_COOKIE = "refresh_token";

export const REFRESH_TOKEN_COOKIE_OPTIONS: CookieOptions = {
	httpOnly: true,
	secure: true,
	sameSite: "strict",
	path: "/api/v1/auth"
};
