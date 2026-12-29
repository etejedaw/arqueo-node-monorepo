import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Provider } from "oidc-provider";
import { EntityManager, In, IsNull, MoreThan, Not, Repository } from "typeorm";

import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import publicUrlConfig from "../common/config/public-url.config";
import type { ConnectedApp } from "../security-log/interfaces/connected-app.interface";
import { SecurityLogService } from "../security-log/security-log.service";
import { UsersService } from "../users/users.service";
import { OauthRecord } from "./entities/oauth-record.entity";
import { clientHostOf } from "./helpers/client-host.helper";
import {
	hashRecordKey,
	isIssuedBeforePasswordChange
} from "./helpers/oauth-record.helper";
import type { Connection } from "./interfaces/connection.interface";
import {
	GRANT_MODEL,
	OAUTH_PROVIDER,
	OAUTH_SCOPES,
	RECORD_OWNER_ENTITY,
	REFRESH_TOKEN_MODEL
} from "./oauth.constants";
import { OauthConnectionNotFoundError } from "./oauth.errors";

@Injectable()
export class OauthConnectionsService {
	private readonly logger = new Logger(OauthConnectionsService.name);

	constructor(
		@InjectRepository(OauthRecord)
		private readonly recordsRepository: Repository<OauthRecord>,
		@Inject(OAUTH_PROVIDER) private readonly provider: Provider,
		@Inject(publicUrlConfig.KEY)
		private readonly publicUrl: ConfigType<typeof publicUrlConfig>,
		private readonly usersService: UsersService,
		private readonly securityLogService: SecurityLogService
	) {}

	async findAll(userId: string): Promise<Connection[]> {
		const expirations = await this.findExpirations(userId);
		if (expirations.size === 0) return [];

		const grants = await this.recordsRepository.find({
			where: {
				model: GRANT_MODEL,
				userId,
				keyHash: In([...expirations.keys()])
			},
			order: { createdAt: "DESC", id: "ASC" }
		});
		const connections = await Promise.all(
			grants.map(async grant => {
				const expiresAt = expirations.get(grant.keyHash);
				if (!expiresAt) return [];

				const { name, host } = await this.describeClient(grant);

				return [
					{
						id: grant.id,
						clientName: name,
						clientHost: host,
						scopes: this.grantedScopes(grant),
						createdAt: grant.createdAt,
						expiresAt
					}
				];
			})
		);

		return connections.flat().filter(({ scopes }) => scopes.length > 0);
	}

	async remove(
		userId: string,
		id: string,
		origin: ClientOrigin
	): Promise<void> {
		const connection = await this.recordsRepository.findOneBy({
			id,
			model: GRANT_MODEL,
			userId
		});
		if (!connection) throw new OauthConnectionNotFoundError(id);

		const app = await this.describeClient(connection);
		await this.recordsRepository.manager.transaction(async manager => {
			await manager.findOne(RECORD_OWNER_ENTITY, {
				where: { id: userId },
				lock: { mode: "for_key_share" }
			});
			const grant = await manager.findOne(OauthRecord, {
				where: { id, model: GRANT_MODEL, userId },
				lock: { mode: "pessimistic_write" }
			});
			if (!grant) throw new OauthConnectionNotFoundError(id);

			const grantId = await this.findGrantId(manager, grant);
			if (grantId) await manager.delete(OauthRecord, { grantId });
			await manager.delete(OauthRecord, { id });
			await this.securityLogService.record(manager, {
				type: "app_disconnected",
				userId,
				actorId: userId,
				origin,
				app
			});
		});
	}

	private async findExpirations(userId: string): Promise<Map<string, Date>> {
		const { passwordChangedAt } = await this.usersService.findById(
			userId,
			"active"
		);
		const refreshTokens = await this.recordsRepository.findBy({
			model: REFRESH_TOKEN_MODEL,
			userId,
			consumedAt: IsNull(),
			expiresAt: MoreThan(new Date())
		});

		const expirations = new Map<string, Date>();
		for (const { grantId, expiresAt, payload } of refreshTokens) {
			if (!grantId || !expiresAt) continue;
			if (
				isIssuedBeforePasswordChange(
					payload.iat ?? 0,
					passwordChangedAt
				)
			)
				continue;
			expirations.set(hashRecordKey(grantId), expiresAt);
		}

		return expirations;
	}

	private async findGrantId(
		manager: EntityManager,
		{ userId, keyHash }: OauthRecord
	): Promise<string | undefined> {
		const records = await manager.find(OauthRecord, {
			select: { id: true, grantId: true },
			where: { userId: userId ?? undefined, grantId: Not(IsNull()) }
		});

		return records
			.map(({ grantId }) => grantId ?? "")
			.find(grantId => hashRecordKey(grantId) === keyHash);
	}

	private async describeClient({
		payload
	}: OauthRecord): Promise<ConnectedApp> {
		const clientId = payload.clientId ?? "";
		const host = clientHostOf(clientId);
		const name = await this.findClientName(clientId);

		return { name: name ?? host ?? clientId, host };
	}

	private async findClientName(
		clientId: string
	): Promise<string | undefined> {
		try {
			return (await this.provider.Client.find(clientId))?.clientName;
		} catch (error) {
			this.logger.warn(
				`Could not read the name of the OAuth client ${clientId}: ${String(error)}`
			);
			return undefined;
		}
	}

	private grantedScopes({ payload }: OauthRecord): string[] {
		const granted = new this.provider.Grant(payload)
			.getResourceScope(this.publicUrl.mcpUrl)
			.split(" ");

		return OAUTH_SCOPES.filter(scope => granted.includes(scope));
	}
}
