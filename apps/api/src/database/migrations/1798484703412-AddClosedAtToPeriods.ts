import { MigrationInterface, QueryRunner } from "typeorm";

export class AddClosedAtToPeriods1798484703412 implements MigrationInterface {
	name = "AddClosedAtToPeriods1798484703412";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE periods ADD closed_at timestamptz`
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE periods DROP COLUMN closed_at`);
	}
}
