import { normalizeIp } from "@nestjs/throttler";
import type { Request } from "express";

import type { MaybeAuthenticatedRequest } from "./maybe-authenticated-request.interface";
import type { RefreshTokenOwnerFinder } from "./refresh-token-owner-finder.type";
import { resolveClientIp } from "./resolve-client-ip";

export function trackClientIp(request: Request): string {
	return `ip:${normalizeIp(resolveClientIp(request))}`;
}

export async function trackByRefreshTokenOwner(
	request: Request,
	findRefreshTokenOwnerId: RefreshTokenOwnerFinder
): Promise<string> {
	const ownerId = await findRefreshTokenOwnerId(request);

	return ownerId ? `user:${ownerId}` : trackClientIp(request);
}

export function trackByAuthenticatedUser(
	request: MaybeAuthenticatedRequest
): string {
	return request.user ? `user:${request.user.id}` : trackClientIp(request);
}
