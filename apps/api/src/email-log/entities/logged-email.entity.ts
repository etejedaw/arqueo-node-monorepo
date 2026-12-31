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

@Entity("email_log")
@Index(["contactId", "periodId", "createdAt"])
export class LoggedEmail {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Index()
	@Column("uuid")
	periodId: string;

	@ManyToOne("Period", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	period: unknown;

	@Column("uuid") contactId: string;

	@ManyToOne("Contact", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	contact: unknown;

	@Index()
	@Column({ type: "uuid", nullable: true })
	versionId: string | null;

	@ManyToOne("SummaryVersion", { onDelete: "CASCADE", nullable: true })
	@JoinColumn()
	version: unknown;

	@Column({ type: "text" }) recipient: string;
	@Column({ type: "text", array: true }) copies: string[];
	@Column({ type: "text" }) fingerprint: string;

	@CreateDateColumn({
		type: "timestamptz",
		default: () => "clock_timestamp()"
	})
	createdAt: Date;

	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
}
