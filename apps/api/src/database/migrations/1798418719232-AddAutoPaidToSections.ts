import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAutoPaidToSections1798418719232 implements MigrationInterface {
	name = "AddAutoPaidToSections1798418719232";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE sections ADD auto_paid boolean NOT NULL DEFAULT false
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE sections DROP COLUMN auto_paid
		`);
	}
}
