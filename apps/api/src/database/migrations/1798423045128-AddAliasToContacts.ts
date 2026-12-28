import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAliasToContacts1798423045128 implements MigrationInterface {
	name = "AddAliasToContacts1798423045128";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE contacts ADD alias varchar
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE contacts DROP COLUMN alias
		`);
	}
}
