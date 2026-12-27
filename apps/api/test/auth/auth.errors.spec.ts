import { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { FILTER_CATCH_EXCEPTIONS } from "@nestjs/common/constants";

import {
	AuthErrorsFilter,
	InvalidCredentialsError,
	LoginLockedError,
	LoginLockedErrorFilter
} from "../../src/auth/auth.errors";
import { DomainError } from "../../src/common/errors/domain.error";

describe("auth errors", () => {
	it.each([
		{
			error: new InvalidCredentialsError(),
			statusCode: 401,
			code: "INVALID_CREDENTIALS",
			message: "The email or password is incorrect"
		}
	])(
		"answers $code with status $statusCode and its Spanish message",
		({ error, statusCode, code, message }) => {
			const { status, json } = catchWith(new AuthErrorsFilter(), error);

			expect(error.code).toBe(code);
			expect(error.message).toBe(message);
			expect(status).toHaveBeenCalledWith(statusCode);
			expect(json).toHaveBeenCalledWith({ statusCode, code, message });
		}
	);

	it("catches exactly the errors of the auth module", () => {
		expect(
			Reflect.getMetadata(FILTER_CATCH_EXCEPTIONS, AuthErrorsFilter)
		).toEqual([InvalidCredentialsError]);
	});

	describe("LoginLockedError", () => {
		const now = new Date("2026-09-01T12:00:00.000Z");

		beforeEach(() => {
			jest.useFakeTimers({ now });
		});

		afterEach(() => {
			jest.useRealTimers();
		});

		it("answers 429 with the same body as any other TOO_MANY_REQUESTS", () => {
			const error = new LoginLockedError(
				new Date(now.getTime() + 60_000)
			);

			const { status, json } = catchWith(
				new LoginLockedErrorFilter(),
				error
			);

			expect(status).toHaveBeenCalledWith(429);
			expect(json).toHaveBeenCalledWith({
				statusCode: 429,
				code: "TOO_MANY_REQUESTS",
				message: "Too many attempts. Wait a moment and try again"
			});
		});

		it.each([
			["a whole hour", 3_600_000, "3600"],
			["part of a second, rounded up", 1_500, "2"],
			["less than a millisecond, as at least one second", 0, "1"]
		])(
			"sends Retry-After with the seconds left of the lock for %s",
			(_, remainingMs, seconds) => {
				const error = new LoginLockedError(
					new Date(now.getTime() + remainingMs)
				);

				const { setHeader } = catchWith(
					new LoginLockedErrorFilter(),
					error
				);

				expect(setHeader).toHaveBeenCalledWith("Retry-After", seconds);
			}
		);

		it("sends no Retry-After when the end of the lock is unknown", () => {
			const { setHeader, status } = catchWith(
				new LoginLockedErrorFilter(),
				new LoginLockedError(null)
			);

			expect(setHeader).not.toHaveBeenCalled();
			expect(status).toHaveBeenCalledWith(429);
		});

		it("is caught only by its own filter", () => {
			expect(
				Reflect.getMetadata(
					FILTER_CATCH_EXCEPTIONS,
					LoginLockedErrorFilter
				)
			).toEqual([LoginLockedError]);
		});
	});
});

function catchWith(filter: ExceptionFilter, error: DomainError) {
	const json = jest.fn();
	const status = jest.fn().mockReturnValue({ json });
	const setHeader = jest.fn();
	const host = {
		switchToHttp: () => ({ getResponse: () => ({ status, setHeader }) })
	} as unknown as ArgumentsHost;

	filter.catch(error, host);

	return { status, json, setHeader };
}
