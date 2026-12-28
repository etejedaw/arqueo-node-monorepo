import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	type Relation,
	UpdateDateColumn
} from "typeorm";

import { Session } from "./session.entity";

@Entity("refresh_tokens")
export class RefreshToken {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Index()
	@Column("uuid")
	sessionId: string;

	@ManyToOne(() => Session, { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	session: Relation<Session>;

	@Column({ type: "text", unique: true }) tokenHash: string;
	@Column({ type: "timestamptz" }) expiresAt: Date;
	@Column({ type: "timestamptz", nullable: true }) rotatedAt: Date | null;
	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
