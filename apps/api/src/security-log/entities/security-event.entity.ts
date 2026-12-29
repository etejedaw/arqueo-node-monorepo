import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	UpdateDateColumn
} from "typeorm";

import type { ChangedField } from "../types/changed-field.type";
import type { SecurityEventType } from "../types/security-event-type.type";
import { SECURITY_EVENT_TYPES } from "../types/security-event-type.type";

@Entity("security_events")
@Index(["createdAt", "id"])
@Index(["userId", "createdAt", "id"])
export class SecurityEvent {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Column({
		type: "enum",
		enum: SECURITY_EVENT_TYPES,
		enumName: "security_event_type"
	})
	type: SecurityEventType;

	@Column({ type: "uuid", nullable: true }) userId: string | null;

	@ManyToOne("User", { onDelete: "SET NULL", nullable: true })
	@JoinColumn()
	user: unknown;

	@Index()
	@Column({ type: "uuid", nullable: true })
	actorId: string | null;

	@ManyToOne("User", { onDelete: "SET NULL", nullable: true })
	@JoinColumn()
	actor: unknown;

	@Index()
	@Column({ type: "text", nullable: true })
	email: string | null;

	@Column({ type: "text", nullable: true }) ip: string | null;
	@Column({ type: "text", nullable: true }) userAgent: string | null;
	@Column({ type: "text", nullable: true }) appName: string | null;
	@Column({ type: "text", nullable: true }) appHost: string | null;

	@Column({ type: "text", array: true, nullable: true })
	changedFields: ChangedField[] | null;

	@CreateDateColumn({
		type: "timestamptz",
		default: () => "clock_timestamp()"
	})
	createdAt: Date;

	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
