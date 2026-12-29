import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLinkedUserToContacts1798526000000 implements MigrationInterface {
	name = "AddLinkedUserToContacts1798526000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE contacts
				ADD linked_user_id uuid,
				ADD CONSTRAINT chk_contacts_linked_user_id CHECK (linked_user_id <> owner_user_id),
				ADD CONSTRAINT fk_contacts_linked_user_id FOREIGN KEY (linked_user_id) REFERENCES users (id) ON DELETE SET NULL
		`);
		await queryRunner.query(`
			CREATE INDEX idx_contacts_linked_user_id ON contacts (linked_user_id)
		`);
		await queryRunner.query(`
			CREATE UNIQUE INDEX idx_contacts_owner_user_id_linked_user_id ON contacts (owner_user_id, linked_user_id) WHERE linked_user_id IS NOT NULL
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			DROP INDEX idx_contacts_owner_user_id_linked_user_id
		`);
		await queryRunner.query(`
			DROP INDEX idx_contacts_linked_user_id
		`);
		await queryRunner.query(`
			ALTER TABLE contacts
				DROP CONSTRAINT fk_contacts_linked_user_id,
				DROP CONSTRAINT chk_contacts_linked_user_id,
				DROP COLUMN linked_user_id
		`);
	}
}
