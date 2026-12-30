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

import type { PasswordLinkKind } from "../types/password-link-kind.type";
import { PASSWORD_LINK_KINDS } from "../types/password-link-kind.type";

@Entity("password_links")
export class PasswordLink {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Index()
	@Column("uuid")
	userId: string;

	@ManyToOne("User", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	user: unknown;

	@Column({
		type: "enum",
		enum: PASSWORD_LINK_KINDS,
		enumName: "password_link_kind"
	})
	kind: PasswordLinkKind;

	@Column({ type: "text", unique: true }) tokenHash: string;
	@Column({ type: "timestamptz" }) expiresAt: Date;
	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
