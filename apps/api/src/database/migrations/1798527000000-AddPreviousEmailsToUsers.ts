import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPreviousEmailsToUsers1798527000000 implements MigrationInterface {
	name = "AddPreviousEmailsToUsers1798527000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE users ADD previous_emails text array NOT NULL DEFAULT '{}'
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE users DROP COLUMN previous_emails
		`);
	}
}
