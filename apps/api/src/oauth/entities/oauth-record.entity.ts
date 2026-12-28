import type { AdapterPayload } from "oidc-provider";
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

@Entity("oauth_records")
@Unique(["model", "keyHash"])
export class OauthRecord {
	@PrimaryGeneratedColumn("uuid") id: string;
	@Column({ type: "text" }) model: string;
	@Column({ type: "text" }) keyHash: string;
	@Column({ type: "jsonb" }) payload: AdapterPayload;

	@Index()
	@Column({ type: "text", nullable: true })
	grantId: string | null;

	@Index()
	@Column({ type: "text", nullable: true })
	uid: string | null;

	@Index()
	@Column({ type: "uuid", nullable: true })
	userId: string | null;

	@ManyToOne("User", { onDelete: "CASCADE", nullable: true })
	@JoinColumn()
	user: unknown;

	@Index()
	@Column({ type: "timestamptz", nullable: true })
	expiresAt: Date | null;

	@Column({ type: "timestamptz", nullable: true }) consumedAt: Date | null;
	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
