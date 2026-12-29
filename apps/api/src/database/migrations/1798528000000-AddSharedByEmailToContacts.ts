import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSharedByEmailToContacts1798528000000 implements MigrationInterface {
	name = "AddSharedByEmailToContacts1798528000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE contacts
				ADD shared_by_email boolean NOT NULL DEFAULT false,
				ADD CONSTRAINT chk_contacts_shared_by_email CHECK (NOT shared_by_email OR email IS NOT NULL)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE contacts
				DROP CONSTRAINT chk_contacts_shared_by_email,
				DROP COLUMN shared_by_email
		`);
	}
}
