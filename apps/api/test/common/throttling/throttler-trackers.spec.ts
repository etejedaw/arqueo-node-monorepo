import type { Request } from "express";

import type { AuthUser } from "../../../src/auth/interfaces/auth-user.interface";
import {
	trackByAuthenticatedUser,
	trackByRefreshTokenOwner,
	trackClientIp
} from "../../../src/common/throttling/throttler-trackers";

const CLIENT_IP = "198.51.100.7";
const OWNER_ID = "4f0c8a2e-6b1d-4c3a-9e7f-2a5b8c1d0e3f";

function requestFrom(realIp: string, user?: Partial<AuthUser>): Request {
	return {
		headers: { "x-real-ip": realIp },
		app: { get: () => 1 },
		user
	} as unknown as Request;
}

describe("trackClientIp", () => {
	it("tracks an IPv4 client by its address", () => {
		expect(trackClientIp(requestFrom(CLIENT_IP))).toBe(`ip:${CLIENT_IP}`);
	});

	it("tracks an IPv6 client by its /64 network, so rotating the rest of the address does not escape the limit", () => {
		expect(trackClientIp(requestFrom("2001:db8:1:2:aaaa::1"))).toBe(
			"ip:2001:db8:1:2::/64"
		);
		expect(trackClientIp(requestFrom("2001:db8:1:2:bbbb::9"))).toBe(
			"ip:2001:db8:1:2::/64"
		);
	});
});

describe("trackByRefreshTokenOwner", () => {
	it("tracks the owner of the refresh token", async () => {
		const findOwnerId = jest.fn().mockResolvedValue(OWNER_ID);
		const request = requestFrom(CLIENT_IP);

		await expect(
			trackByRefreshTokenOwner(request, findOwnerId)
		).resolves.toBe(`user:${OWNER_ID}`);
		expect(findOwnerId).toHaveBeenCalledWith(request);
	});

	it("tracks the client IP when the refresh token has no owner", async () => {
		await expect(
			trackByRefreshTokenOwner(
				requestFrom(CLIENT_IP),
				jest.fn().mockResolvedValue(null)
			)
		).resolves.toBe(`ip:${CLIENT_IP}`);
	});
});

describe("trackByAuthenticatedUser", () => {
	it("tracks the authenticated user", () => {
		expect(
			trackByAuthenticatedUser(requestFrom(CLIENT_IP, { id: OWNER_ID }))
		).toBe(`user:${OWNER_ID}`);
	});

	it("tracks the client IP when nobody is authenticated", () => {
		expect(trackByAuthenticatedUser(requestFrom(CLIENT_IP))).toBe(
			`ip:${CLIENT_IP}`
		);
	});
});
