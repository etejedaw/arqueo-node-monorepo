import { EventEmitter } from "node:events";

import { type ArgumentsHost, Logger } from "@nestjs/common";
import type { NextFunction, Response } from "express";

import { sendError } from "../../../src/common/filters/send-error";
import { ClientErrorLogMiddleware } from "../../../src/common/middleware/client-error-log.middleware";
import type { MaybeAuthenticatedRequest } from "../../../src/common/throttling/maybe-authenticated-request.interface";

type FakeResponse = Response & EventEmitter;

function requestFor(
	overrides: Partial<MaybeAuthenticatedRequest> = {}
): MaybeAuthenticatedRequest {
	return {
		method: "POST",
		originalUrl: "/api/v1/auth/refresh",
		ip: "198.51.100.7",
		headers: {},
		app: { get: () => 0 },
		...overrides
	} as unknown as MaybeAuthenticatedRequest;
}

function responseWith(statusCode: number): FakeResponse {
	return Object.assign(new EventEmitter(), {
		statusCode,
		status: jest.fn().mockReturnThis(),
		json: jest.fn().mockReturnThis()
	}) as unknown as FakeResponse;
}

function hostFor(response: FakeResponse): ArgumentsHost {
	return {
		switchToHttp: () => ({ getResponse: () => response })
	} as unknown as ArgumentsHost;
}

function finish(
	request: MaybeAuthenticatedRequest,
	response: FakeResponse
): void {
	new ClientErrorLogMiddleware().use(
		request,
		response,
		jest.fn() as NextFunction
	);
	response.emit("finish");
}

describe("ClientErrorLogMiddleware", () => {
	let warn: jest.SpyInstance;

	beforeEach(() => {
		warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
	});

	afterEach(() => {
		warn.mockRestore();
	});

	it("calls next before the response finishes", () => {
		const next = jest.fn() as NextFunction;

		new ClientErrorLogMiddleware().use(
			requestFor(),
			responseWith(401),
			next
		);

		expect(next).toHaveBeenCalledTimes(1);
		expect(warn).not.toHaveBeenCalled();
	});

	it("logs a client error with its method, path, status, code and ip", () => {
		const response = responseWith(401);
		sendError(hostFor(response), {
			statusCode: 401,
			code: "REFRESH_TOKEN_INVALID",
			message: "Invalid refresh token"
		});

		finish(requestFor(), response);

		expect(warn).toHaveBeenCalledWith(
			"POST /api/v1/auth/refresh 401 REFRESH_TOKEN_INVALID ip=198.51.100.7"
		);
	});

	it("adds the user of an authenticated request", () => {
		finish(
			requestFor({
				method: "GET",
				originalUrl: "/api/v1/periods/2026/12",
				user: { id: "user-1" } as MaybeAuthenticatedRequest["user"]
			}),
			responseWith(404)
		);

		expect(warn).toHaveBeenCalledWith(
			"GET /api/v1/periods/2026/12 404 user=user-1 ip=198.51.100.7"
		);
	});

	it.each([200, 204, 304, 500, 503])("does not log a %i", statusCode => {
		finish(requestFor(), responseWith(statusCode));

		expect(warn).not.toHaveBeenCalled();
	});

	it.each([400, 429, 499])("logs a %i", statusCode => {
		finish(requestFor(), responseWith(statusCode));

		expect(warn).toHaveBeenCalledTimes(1);
	});
});
