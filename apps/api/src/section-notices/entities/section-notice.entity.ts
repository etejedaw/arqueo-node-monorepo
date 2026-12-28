import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	OneToOne,
	PrimaryGeneratedColumn,
	UpdateDateColumn
} from "typeorm";

import type { NoticeRow } from "../interfaces/notice-row.interface";

@Entity("section_notices")
export class SectionNotice {
	@PrimaryGeneratedColumn("uuid") id: string;
	@Column("uuid") sectionId: string;

	@OneToOne("Section", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	section: unknown;

	@Index()
	@Column("uuid")
	contactId: string;

	@ManyToOne("Contact", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	contact: unknown;

	@Column({ type: "jsonb" }) rowsBefore: NoticeRow[];
	@Column({ type: "boolean", default: false }) reachesFollowing: boolean;
	@Column({ type: "integer", default: 0 }) attempts: number;

	@Index()
	@Column({ type: "timestamptz" })
	sendAt: Date;

	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
