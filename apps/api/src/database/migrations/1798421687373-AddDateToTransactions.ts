import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDateToTransactions1798421687373 implements MigrationInterface {
	name = "AddDateToTransactions1798421687373";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE transactions ADD date date
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE transactions DROP COLUMN date
		`);
	}
}
