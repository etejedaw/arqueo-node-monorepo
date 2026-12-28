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

@Entity("sessions")
export class Session {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Index()
	@Column("uuid")
	userId: string;

	@ManyToOne("User", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	user: unknown;

	@Column({ type: "text", nullable: true }) userAgent: string | null;
	@Column({ type: "timestamptz" }) lastUsedAt: Date;
	@Column({ type: "timestamptz", default: () => "now()" })
	authenticatedAt: Date;
	@Column({ type: "timestamptz" }) expiresAt: Date;
	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
