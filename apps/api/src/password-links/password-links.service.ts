import { Inject, Injectable } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { EntityManager, MoreThan } from "typeorm";

import publicUrlConfig from "../common/config/public-url.config";
import type { BrandedEmail } from "../mail/interfaces/branded-email.interface";
import { PasswordLink } from "./entities/password-link.entity";
import { composePasswordLinkEmail } from "./helpers/compose-password-link-email.helper";
import {
	generatePasswordLinkToken,
	hashPasswordLinkToken
} from "./helpers/password-link-token.helper";
import type { PasswordLinkDraft } from "./interfaces/password-link-draft.interface";
import {
	MS_PER_HOUR,
	PASSWORD_LINK_LIFETIME_HOURS,
	RECOVERY_WAIT_MS
} from "./password-links.constants";
import type { PasswordLinkKind } from "./types/password-link-kind.type";

@Injectable()
export class PasswordLinksService {
	constructor(
		@Inject(publicUrlConfig.KEY)
		private readonly publicUrl: ConfigType<typeof publicUrlConfig>
	) {}

	draft(kind: PasswordLinkKind): PasswordLinkDraft {
		return {
			kind,
			token: generatePasswordLinkToken(),
			expiresInHours: PASSWORD_LINK_LIFETIME_HOURS[kind]
		};
	}

	composeEmail(link: PasswordLinkDraft, userName: string): BrandedEmail {
		return composePasswordLinkEmail(link, userName, this.publicUrl.origin);
	}

	async save(
		manager: EntityManager,
		userId: string,
		{ kind, token, expiresInHours }: PasswordLinkDraft
	): Promise<void> {
		await manager.insert(PasswordLink, {
			userId,
			kind,
			tokenHash: hashPasswordLinkToken(token),
			expiresAt: new Date(Date.now() + expiresInHours * MS_PER_HOUR)
		});
	}

	async wasRecentlyRequested(
		manager: EntityManager,
		userId: string
	): Promise<boolean> {
		return await manager.existsBy(PasswordLink, {
			userId,
			kind: "recovery",
			createdAt: MoreThan(new Date(Date.now() - RECOVERY_WAIT_MS))
		});
	}

	async findOwnerId(
		manager: EntityManager,
		token: string
	): Promise<string | null> {
		const link = await manager.findOneBy(PasswordLink, {
			tokenHash: hashPasswordLinkToken(token),
			expiresAt: MoreThan(new Date())
		});

		return link?.userId ?? null;
	}

	async revokeAll(manager: EntityManager, userId: string): Promise<void> {
		await manager.delete(PasswordLink, { userId });
	}
}
