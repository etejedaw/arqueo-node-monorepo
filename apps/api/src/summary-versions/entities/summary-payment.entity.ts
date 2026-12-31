import type { Relation } from "typeorm";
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

import { SummaryVersion } from "./summary-version.entity";

@Entity("summary_payments")
@Index(["periodId", "contactId", "createdAt"])
export class SummaryPayment {
	@PrimaryGeneratedColumn("uuid") id: string;
	@Column("uuid") periodId: string;

	@ManyToOne("Period", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	period: unknown;

	@Index()
	@Column("uuid")
	contactId: string;

	@ManyToOne("Contact", {
		deferrable: "INITIALLY DEFERRED",
		nullable: false
	})
	@JoinColumn()
	contact: unknown;

	@Index()
	@Column("uuid")
	versionId: string;

	@ManyToOne(() => SummaryVersion, {
		deferrable: "INITIALLY DEFERRED",
		nullable: false
	})
	@JoinColumn()
	version: Relation<SummaryVersion>;

	@Column({ type: "bigint" }) amount: number;

	@CreateDateColumn({
		type: "timestamptz",
		default: () => "clock_timestamp()"
	})
	createdAt: Date;

	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
