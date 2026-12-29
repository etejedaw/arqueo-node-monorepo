import {
	Check,
	Column,
	CreateDateColumn,
	DeleteDateColumn,
	Entity,
	Index,
	JoinColumn,
	ManyToOne,
	PrimaryGeneratedColumn,
	UpdateDateColumn
} from "typeorm";

@Entity("contacts")
@Index(["ownerUserId", "email"], { unique: true, where: "email IS NOT NULL" })
@Index(["ownerUserId", "linkedUserId"], {
	unique: true,
	where: "linked_user_id IS NOT NULL"
})
@Check("chk_contacts_linked_user_id", "linked_user_id <> owner_user_id")
export class Contact {
	@PrimaryGeneratedColumn("uuid") id: string;

	@Index()
	@Column("uuid")
	ownerUserId: string;

	@ManyToOne("User", { onDelete: "CASCADE", nullable: false })
	@JoinColumn()
	ownerUser: unknown;

	@Column() name: string;
	@Column({ type: "varchar", nullable: true }) alias: string | null;
	@Column({ type: "varchar", nullable: true }) email: string | null;

	@Index()
	@Column({ type: "uuid", nullable: true })
	linkedUserId: string | null;

	@ManyToOne("User", { onDelete: "SET NULL" })
	@JoinColumn()
	linkedUser: unknown;

	@CreateDateColumn({ type: "timestamptz" }) createdAt: Date;
	@UpdateDateColumn({ type: "timestamptz" }) updatedAt: Date;
	@DeleteDateColumn({ type: "timestamptz" }) deletedAt: Date | null;
}
