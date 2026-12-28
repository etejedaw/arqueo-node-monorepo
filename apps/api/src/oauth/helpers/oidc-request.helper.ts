import type { Request } from "express";

import { SESSION_COOKIE } from "../oauth.constants";

export function usePublicOrigin(request: Request, origin: string): void {
	const { protocol, host } = new URL(origin);
	request.headers["x-forwarded-proto"] = protocol.slice(0, -1);
	request.headers["x-forwarded-host"] = host;
}

export function forgetPreviousAccount(request: Request): void {
	const cookies = request.headers.cookie?.split(/;\s*/) ?? [];
	request.headers.cookie = cookies
		.filter(cookie => !cookie.startsWith(SESSION_COOKIE))
		.join("; ");
}
