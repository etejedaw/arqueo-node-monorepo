import type { Adapter, AdapterPayload } from "oidc-provider";
import { errors } from "oidc-provider";
import { EntityManager, FindOptionsWhere, IsNull, Repository } from "typeorm";

import { OauthRecord } from "../entities/oauth-record.entity";
import {
	hashRecordKey,
	isRecordExpired,
	recordExpiresAt
} from "../helpers/oauth-record.helper";
import {
	GRANT_MODEL,
	GRANTED_MODELS,
	RECORD_OWNER_ENTITY
} from "../oauth.constants";

export class OauthRecordAdapter implements Adapter {
	constructor(
		private readonly model: string,
		private readonly recordsRepository: Repository<OauthRecord>
	) {}

	async upsert(
		id: string,
		{ jti: _secretId, ...payload }: AdapterPayload,
		expiresInSeconds?: number
	): Promise<void> {
		const record = {
			model: this.model,
			keyHash: hashRecordKey(id),
			payload: payload as object,
			grantId: payload.grantId ?? null,
			uid: payload.uid ?? null,
			userId: payload.accountId ?? null,
			expiresAt: recordExpiresAt(expiresInSeconds, new Date())
		};

		await this.recordsRepository.manager.transaction(async manager => {
			if (GRANTED_MODELS.includes(this.model))
				await this.holdGrant(manager, payload);
			await manager.upsert(OauthRecord, record, ["model", "keyHash"]);
		});
	}

	async find(id: string): Promise<AdapterPayload | undefined> {
		const payload = await this.findPayload({ keyHash: hashRecordKey(id) });
		if (!payload || this.model === "Client") return payload;

		return { ...payload, jti: id };
	}

	async findByUid(uid: string): Promise<AdapterPayload | undefined> {
		return await this.findPayload({ uid });
	}

	findByUserCode(): Promise<undefined> {
		return Promise.resolve(undefined);
	}

	async consume(id: string): Promise<void> {
		const { affected } = await this.recordsRepository.update(
			{
				model: this.model,
				keyHash: hashRecordKey(id),
				consumedAt: IsNull()
			},
			{ consumedAt: new Date() }
		);
		if (affected !== 1) throw new errors.InvalidGrant("already used");
	}

	async destroy(id: string): Promise<void> {
		await this.recordsRepository.delete({
			model: this.model,
			keyHash: hashRecordKey(id)
		});
	}

	async revokeByGrantId(grantId: string): Promise<void> {
		await this.recordsRepository.delete({ model: this.model, grantId });
	}

	private async holdGrant(
		manager: EntityManager,
		{ accountId, grantId }: AdapterPayload
	): Promise<void> {
		await manager.findOne(RECORD_OWNER_ENTITY, {
			where: { id: accountId },
			lock: { mode: "for_key_share" }
		});
		const grant = await manager.findOne(OauthRecord, {
			where: {
				model: GRANT_MODEL,
				keyHash: hashRecordKey(grantId ?? "")
			},
			lock: { mode: "pessimistic_read" }
		});
		if (!grant) throw new errors.InvalidGrant("grant not found");
	}

	private async findPayload(
		where: FindOptionsWhere<OauthRecord>
	): Promise<AdapterPayload | undefined> {
		const record = await this.recordsRepository.findOneBy({
			...where,
			model: this.model
		});
		if (!record || isRecordExpired(record.expiresAt, new Date()))
			return undefined;

		return {
			...record.payload,
			...(record.consumedAt && { consumed: true })
		};
	}
}
