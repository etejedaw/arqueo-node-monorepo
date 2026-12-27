import { randomBytes } from "node:crypto";

import { Injectable, OnModuleInit } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

import { HashingService } from "../common/hashing/hashing.service";
import { UserNotFoundError } from "../users/users.errors";
import { UsersService } from "../users/users.service";
import { InvalidCredentialsError, LoginLockedError } from "./auth.errors";
import { LoginUserDto } from "./dto/login-user.dto";
import { AuthTokens } from "./interfaces/auth-tokens.interface";
import { JwtPayload } from "./interfaces/jwt-payload.interface";
import { LockoutsService } from "./lockouts/lockouts.service";
import { InvalidRefreshTokenError } from "./sessions/sessions.errors";
import { SessionsService } from "./sessions/sessions.service";

const DUMMY_PASSWORD_BYTES = 32;

const UNKNOWN_IP = "";

@Injectable()
export class AuthService implements OnModuleInit {
	private dummyPasswordHash: string;

	constructor(
		private readonly usersService: UsersService,
		private readonly hashingService: HashingService,
		private readonly jwtService: JwtService,
		private readonly sessionsService: SessionsService,
		private readonly lockoutsService: LockoutsService
	) {}

	async onModuleInit(): Promise<void> {
		this.dummyPasswordHash = await this.hashingService.hash(
			randomBytes(DUMMY_PASSWORD_BYTES).toString("base64url")
		);
	}

	async login(
		loginUserDto: LoginUserDto,
		ip = UNKNOWN_IP
	): Promise<AuthTokens> {
		const { email, password } = loginUserDto;
		if (!(await this.lockoutsService.tryReserveAttempt(email, ip)))
			throw new LoginLockedError(
				await this.lockoutsService.lockedUntil(email, ip)
			);

		try {
			const user = await this.usersService.findByEmail(email);
			const matchPassword = await this.hashingService.verify(
				password,
				user?.password ?? this.dummyPasswordHash
			);
			if (!user || !matchPassword) {
				await this.lockoutsService.recordFailure(email, ip);
				throw new InvalidCredentialsError();
			}

			await this.lockoutsService.reset(email, ip);

			return {
				accessToken: await this.signAccessToken(user.id),
				refreshToken: await this.sessionsService.create(user.id)
			};
		} finally {
			await this.lockoutsService.releaseAttempt(email, ip);
		}
	}

	async refresh(refreshToken: string | undefined): Promise<AuthTokens> {
		if (!refreshToken) throw new InvalidRefreshTokenError();

		const ownerId = await this.sessionsService.findOwnerId(refreshToken);
		if (!ownerId || !(await this.isActiveUser(ownerId)))
			throw new InvalidRefreshTokenError();

		const rotated = await this.sessionsService.rotate(refreshToken);

		return {
			accessToken: await this.signAccessToken(rotated.userId),
			refreshToken: rotated.replacement
		};
	}

	async logout(refreshToken: string | undefined): Promise<void> {
		if (refreshToken) await this.sessionsService.revoke(refreshToken);
	}

	private async signAccessToken(userId: string): Promise<string> {
		const payload: JwtPayload = { sub: userId };
		return await this.jwtService.signAsync(payload);
	}

	private async isActiveUser(userId: string): Promise<boolean> {
		try {
			await this.usersService.findById(userId, "active");
			return true;
		} catch (error) {
			if (error instanceof UserNotFoundError) return false;
			throw error;
		}
	}
}
