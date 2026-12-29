import { isIP } from "node:net";

import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, In, Repository, SelectQueryBuilder } from "typeorm";

import type { ClientOrigin } from "../common/client-origin/client-origin.interface";
import { ActivityQueryDto } from "./dto/activity-query.dto";
import { SecurityEventsQueryDto } from "./dto/security-events-query.dto";
import { SecurityEvent } from "./entities/security-event.entity";
import type { ActivityEvent } from "./interfaces/activity-event.interface";
import type { AuditedEvent } from "./interfaces/audited-event.interface";
import type { ErasedPerson } from "./interfaces/erased-person.interface";
import type { EventPage } from "./interfaces/event-page.interface";
import type { Person } from "./interfaces/person.interface";
import type { SecurityAction } from "./interfaces/security-action.interface";
import {
	ANONYMOUS_EVENT_TYPES,
	BUSINESS_TIME_ZONE,
	DEFAULT_PAGE_SIZE,
	PERSON_ENTITY
} from "./security-log.constants";

@Injectable()
export class SecurityLogService {
	private readonly keyShareLock = { mode: "for_key_share" } as const;

	constructor(
		@InjectRepository(SecurityEvent)
		private readonly eventsRepository: Repository<SecurityEvent>
	) {}

	async record(
		manager: EntityManager,
		{ type, userId, actorId, origin, changedFields, app }: SecurityAction
	): Promise<void> {
		const existingIds = await this.holdPeople(manager, [userId, actorId]);
		const isActorGone = actorId !== null && !existingIds.has(actorId);

		await manager.insert(SecurityEvent, {
			type,
			userId: userId && existingIds.has(userId) ? userId : null,
			actorId: isActorGone ? null : actorId,
			...(!isActorGone && this.toStoredOrigin(origin)),
			changedFields: changedFields ?? null,
			appName: app?.name ?? null,
			appHost: app?.host ?? null
		});
	}

	async recordFailedLogin(
		email: string,
		origin: ClientOrigin,
		causedLock: boolean
	): Promise<void> {
		await this.eventsRepository.manager.transaction(async manager => {
			const account = await manager.findOne<Person>(PERSON_ENTITY, {
				select: { id: true },
				where: { email },
				withDeleted: true,
				lock: this.keyShareLock
			});
			const attempt = {
				...(account ? { userId: account.id } : { email }),
				...this.toStoredOrigin(origin)
			};

			await manager.insert(SecurityEvent, {
				type: "login_failed",
				...attempt
			});
			if (causedLock)
				await manager.insert(SecurityEvent, {
					type: "login_locked",
					...attempt
				});
		});
	}

	async erasePerson(
		manager: EntityManager,
		{ id, email, previousEmails }: ErasedPerson
	): Promise<void> {
		const withoutOrigin = { ip: null, userAgent: null };
		const withoutPerson = {
			...withoutOrigin,
			userId: null,
			email: null,
			appName: null,
			appHost: null,
			changedFields: null
		};

		await manager.update(SecurityEvent, { userId: id }, withoutPerson);
		await manager.update(
			SecurityEvent,
			{ email: In([email, ...previousEmails]) },
			withoutPerson
		);
		await manager.update(
			SecurityEvent,
			{ actorId: id },
			{ ...withoutOrigin, actorId: null }
		);
	}

	async findOwn(
		userId: string,
		query: ActivityQueryDto
	): Promise<EventPage<ActivityEvent>> {
		const events = this.eventsRepository
			.createQueryBuilder("event")
			.where("event.userId = :userId", { userId });
		const { events: page, nextCursor } = await this.findPage(events, query);

		return {
			events: page.map(event => toActivityEvent(event)),
			nextCursor
		};
	}

	async findAll({
		userId,
		...query
	}: SecurityEventsQueryDto): Promise<EventPage<AuditedEvent>> {
		const events = this.eventsRepository
			.createQueryBuilder("event")
			.withDeleted()
			.leftJoin("event.user", "account")
			.addSelect(["account.id", "account.name", "account.email"])
			.leftJoin("event.actor", "actor")
			.addSelect(["actor.id", "actor.name", "actor.email"]);
		if (userId)
			events.where(
				"(event.userId = :userId OR event.actorId = :userId)",
				{ userId }
			);
		const { events: page, nextCursor } = await this.findPage(events, query);

		return { events: page.map(event => toAuditedEvent(event)), nextCursor };
	}

	private async holdPeople(
		manager: EntityManager,
		ids: (string | null)[]
	): Promise<Set<string>> {
		const people = await manager.find<Person>(PERSON_ENTITY, {
			select: { id: true },
			where: { id: In(ids.filter(id => id !== null)) },
			order: { id: "ASC" },
			withDeleted: true,
			lock: this.keyShareLock
		});

		return new Set(people.map(({ id }) => id));
	}

	private toStoredOrigin({ ip, userAgent }: ClientOrigin) {
		return { ip: isIP(ip) ? ip : null, userAgent };
	}

	private async findPage(
		events: SelectQueryBuilder<SecurityEvent>,
		{ type, from, to, cursor, limit = DEFAULT_PAGE_SIZE }: ActivityQueryDto
	): Promise<EventPage<SecurityEvent>> {
		if (type) events.andWhere("event.type = :type", { type });
		if (from)
			events.andWhere(
				"event.createdAt >= CAST(:from AS date)::timestamp AT TIME ZONE :timeZone",
				{ from, timeZone: BUSINESS_TIME_ZONE }
			);
		if (to)
			events.andWhere(
				"event.createdAt < (CAST(:to AS date) + 1)::timestamp AT TIME ZONE :timeZone",
				{ to, timeZone: BUSINESS_TIME_ZONE }
			);
		if (cursor)
			events.andWhere(
				`(event.createdAt, event.id) < (${events
					.subQuery()
					.select(["previous.createdAt", "previous.id"])
					.from(SecurityEvent, "previous")
					.where("previous.id = :cursor")
					.getQuery()})`,
				{ cursor }
			);

		const found = await events
			.orderBy("event.createdAt", "DESC")
			.addOrderBy("event.id", "DESC")
			.limit(limit + 1)
			.getMany();
		const page = found.slice(0, limit);

		return {
			events: page,
			nextCursor: found.length > limit ? (page.at(-1)?.id ?? null) : null
		};
	}
}

function toActivityEvent(event: SecurityEvent): ActivityEvent {
	const byAdmin = isDoneByAnother(event);

	return {
		id: event.id,
		type: event.type,
		createdAt: event.createdAt,
		ip: byAdmin ? null : event.ip,
		userAgent: byAdmin ? null : event.userAgent,
		appName: event.appName,
		appHost: event.appHost,
		changedFields: event.changedFields,
		byAdmin
	};
}

function toAuditedEvent(event: SecurityEvent): AuditedEvent {
	const account = event.user as Person | null;
	const actor = event.actor as Person | null;

	return {
		...toActivityEvent(event),
		ip: event.ip,
		userAgent: event.userAgent,
		email: event.email,
		account,
		accountDeleted: !account && !event.email,
		actor,
		actorDeleted: !actor && !ANONYMOUS_EVENT_TYPES.includes(event.type)
	};
}

function isDoneByAnother({ type, userId, actorId }: SecurityEvent): boolean {
	return !ANONYMOUS_EVENT_TYPES.includes(type) && actorId !== userId;
}
