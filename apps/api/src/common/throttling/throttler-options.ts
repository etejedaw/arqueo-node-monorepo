import {
	ThrottlerGenerateKeyFunction,
	ThrottlerModuleOptions
} from "@nestjs/throttler";
import type { Request } from "express";

import type { RefreshTokenOwnerFinder } from "./refresh-token-owner-finder.type";
import {
	trackByAuthenticatedUser,
	trackByRefreshTokenOwner,
	trackClientIp
} from "./throttler-trackers";
import {
	GLOBAL_LIMIT,
	LOGIN_LIMIT,
	PASSWORD_CHANGE_LIMIT,
	PASSWORD_LINK_LIMIT,
	REFRESH_LIMIT,
	SUMMARY_EMAIL_LIMIT
} from "./throttling.constants";

const oneKeyForAllRoutes: ThrottlerGenerateKeyFunction = (
	_context,
	tracker,
	throttlerName
) => `${throttlerName}-${tracker}`;

export function createThrottlerOptions(
	findRefreshTokenOwnerId: RefreshTokenOwnerFinder
): ThrottlerModuleOptions {
	return {
		getTracker: request => trackClientIp(request as Request),
		throttlers: [
			{ ...GLOBAL_LIMIT, generateKey: oneKeyForAllRoutes },
			LOGIN_LIMIT,
			PASSWORD_LINK_LIMIT,
			{
				...REFRESH_LIMIT,
				getTracker: request =>
					trackByRefreshTokenOwner(
						request as Request,
						findRefreshTokenOwnerId
					)
			},
			{
				...PASSWORD_CHANGE_LIMIT,
				getTracker: request =>
					trackByAuthenticatedUser(request as Request)
			},
			{
				...SUMMARY_EMAIL_LIMIT,
				getTracker: request =>
					trackByAuthenticatedUser(request as Request)
			}
		]
	};
}
