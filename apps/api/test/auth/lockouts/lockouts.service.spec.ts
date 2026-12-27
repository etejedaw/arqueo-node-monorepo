import { Test } from "@nestjs/testing";

import { LockoutsService } from "../../../src/auth/lockouts/lockouts.service";

const NOW = new Date("2026-09-01T12:00:00.000Z");
const EMAIL = "ada@arqueo.local";
const OTHER_EMAIL = "grace@arqueo.local";
const IP = "203.0.113.10";
const OTHER_IP = "198.51.100.20";
const MINUTE_MS = 60_000;
const LOCK_DURATION_MS = 60 * MINUTE_MS;
const MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP = 3;
const MAX_FAILED_ATTEMPTS_PER_EMAIL = 20;

function after(date: Date, ms: number): Date {
	return new Date(date.getTime() + ms);
}

function ipNumber(index: number): string {
	return `192.0.2.${index + 1}`;
}

describe("LockoutsService", () => {
	let service: LockoutsService;

	async function fail(email: string, ip: string, times = 1): Promise<void> {
		for (let failure = 0; failure < times; failure++)
			await service.recordFailure(email, ip);
	}

	async function failFromManyIps(email: string, ips: number): Promise<void> {
		for (let index = 0; index < ips; index++)
			await fail(email, ipNumber(index));
	}

	beforeEach(async () => {
		jest.useFakeTimers({ now: NOW });

		const moduleRef = await Test.createTestingModule({
			providers: [LockoutsService]
		}).compile();

		service = moduleRef.get(LockoutsService);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	describe("by email and IP", () => {
		it("lets a login through after two failures", async () => {
			await fail(EMAIL, IP, 2);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
		});

		it("locks the email from that IP for an hour after three failures", async () => {
			await fail(EMAIL, IP, MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				false
			);
			await expect(service.lockedUntil(EMAIL, IP)).resolves.toEqual(
				after(NOW, LOCK_DURATION_MS)
			);
		});

		it("does not lock the same email from another IP nor another email from the same IP", async () => {
			await fail(EMAIL, IP, MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP);

			await expect(
				service.tryReserveAttempt(EMAIL, OTHER_IP)
			).resolves.toBe(true);
			await expect(
				service.tryReserveAttempt(OTHER_EMAIL, IP)
			).resolves.toBe(true);
		});

		it("lets the login through again once the lock is over", async () => {
			await fail(EMAIL, IP, MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP);

			jest.advanceTimersByTime(LOCK_DURATION_MS - 1);
			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				false
			);
			jest.advanceTimersByTime(1);
			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
		});

		it("forgets the failures an hour after the last one", async () => {
			await fail(EMAIL, IP, 2);
			jest.advanceTimersByTime(LOCK_DURATION_MS);
			await fail(EMAIL, IP, 2);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
		});

		it("starts over from zero after a reset", async () => {
			await fail(EMAIL, IP, 2);
			await service.reset(EMAIL, IP);
			await fail(EMAIL, IP, 2);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
		});
	});

	describe("by email from every IP", () => {
		it("locks the email from every IP after twenty failures spread among IPs", async () => {
			await failFromManyIps(EMAIL, MAX_FAILED_ATTEMPTS_PER_EMAIL);

			await expect(
				service.tryReserveAttempt(EMAIL, OTHER_IP)
			).resolves.toBe(false);
			await expect(service.lockedUntil(EMAIL, OTHER_IP)).resolves.toEqual(
				after(NOW, LOCK_DURATION_MS)
			);
		});

		it("lets the email through after nineteen failures spread among IPs", async () => {
			await failFromManyIps(EMAIL, MAX_FAILED_ATTEMPTS_PER_EMAIL - 1);

			await expect(
				service.tryReserveAttempt(EMAIL, OTHER_IP)
			).resolves.toBe(true);
		});

		it("does not lock other emails", async () => {
			await failFromManyIps(EMAIL, MAX_FAILED_ATTEMPTS_PER_EMAIL);

			await expect(
				service.tryReserveAttempt(OTHER_EMAIL, OTHER_IP)
			).resolves.toBe(true);
		});

		it("is not undone by a reset after a correct login", async () => {
			await failFromManyIps(EMAIL, MAX_FAILED_ATTEMPTS_PER_EMAIL - 1);
			await service.reset(EMAIL, ipNumber(0));
			await fail(EMAIL, OTHER_IP);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				false
			);
		});
	});

	describe("reservations", () => {
		it("reserves at most three simultaneous attempts for an email and IP", async () => {
			const reserved = [];
			for (let attempt = 0; attempt < 4; attempt++)
				reserved.push(await service.tryReserveAttempt(EMAIL, IP));

			expect(reserved).toEqual([true, true, true, false]);
		});

		it("gives an attempt back when it is released", async () => {
			for (let attempt = 0; attempt < 3; attempt++)
				await service.tryReserveAttempt(EMAIL, IP);

			await service.releaseAttempt(EMAIL, IP);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
		});

		it("counts the pending attempts of an email along with its failures", async () => {
			await failFromManyIps(EMAIL, MAX_FAILED_ATTEMPTS_PER_EMAIL - 1);

			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				true
			);
			await expect(
				service.tryReserveAttempt(EMAIL, OTHER_IP)
			).resolves.toBe(false);
		});

		it("does not keep the email reservation when the email and IP refuse it", async () => {
			for (let attempt = 0; attempt < 3; attempt++)
				await service.tryReserveAttempt(EMAIL, IP);
			await expect(service.tryReserveAttempt(EMAIL, IP)).resolves.toBe(
				false
			);

			const reserved = [];
			for (
				let index = 0;
				index < MAX_FAILED_ATTEMPTS_PER_EMAIL - 3;
				index++
			)
				reserved.push(
					await service.tryReserveAttempt(EMAIL, ipNumber(index))
				);

			expect(reserved.every(Boolean)).toBe(true);
			await expect(
				service.tryReserveAttempt(EMAIL, OTHER_IP)
			).resolves.toBe(false);
		});
	});

	describe("lockedUntil", () => {
		it("is null when nothing is locked", async () => {
			await fail(EMAIL, IP, 2);

			await expect(service.lockedUntil(EMAIL, IP)).resolves.toBeNull();
		});

		it("is the later end when the email and the email with the IP are both locked", async () => {
			await fail(EMAIL, IP, MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP);
			jest.advanceTimersByTime(MINUTE_MS);
			await failFromManyIps(
				EMAIL,
				MAX_FAILED_ATTEMPTS_PER_EMAIL -
					MAX_FAILED_ATTEMPTS_PER_EMAIL_AND_IP
			);

			await expect(service.lockedUntil(EMAIL, IP)).resolves.toEqual(
				after(NOW, MINUTE_MS + LOCK_DURATION_MS)
			);
		});
	});
});
