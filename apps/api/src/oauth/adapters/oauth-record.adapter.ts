import type { Adapter, AdapterPayload } from "oidc-provider";
import { errors } from "oidc-provider";
import { FindOptionsWhere, IsNull, Repository } from "typeorm";

import { OauthRecord } from "../entities/oauth-record.entity";
import {
	hashRecordKey,
	isRecordExpired,
	recordExpiresAt
} from "../helpers/oauth-record.helper";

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
		await this.recordsRepository.upsert(
			{
				model: this.model,
				keyHash: hashRecordKey(id),
				payload: payload as object,
				grantId: payload.grantId ?? null,
				uid: payload.uid ?? null,
				userId: payload.accountId ?? null,
				expiresAt: recordExpiresAt(expiresInSeconds, new Date())
			},
			["model", "keyHash"]
		);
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
