import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	Unique,
	UpdateDateColumn
} from "typeorm";

import type { SummaryContent } from "../interfaces/summary-content.interface";

@Entity("summary_versions")
@Unique(["periodId", "contactId", "number"])
@Unique(["periodId", "contactId", "fingerprint"])
export class SummaryVersion {
	@PrimaryGeneratedColumn("uuid") id: string;
	@Column("uuid") periodId: string;

	@ManyToOne("Period", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	period: unknown;

	@Index()
	@Column("uuid")
	contactId: string;

	@ManyToOne("Contact", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	contact: unknown;

	@Column({ type: "integer" }) number: number;
	@Column({ type: "text" }) fingerprint: string;
	@Column({ type: "bigint" }) total: number;
	@Column({ type: "jsonb" }) content: SummaryContent;

	@CreateDateColumn({
		type: "timestamptz",
		default: () => "clock_timestamp()"
	})
	createdAt: Date;

	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
