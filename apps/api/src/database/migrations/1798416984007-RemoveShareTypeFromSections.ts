import { MigrationInterface, QueryRunner } from "typeorm";

export class RemoveShareTypeFromSections1798416984007 implements MigrationInterface {
	name = "RemoveShareTypeFromSections1798416984007";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			UPDATE transactions
			SET share_type = sections.share_type, share_value = sections.share_value
			FROM sections
			WHERE sections.id = transactions.section_id
				AND sections.type = 'expense'
				AND sections.share_type = 'fixed'
				AND transactions.share_type IS NULL
				AND NOT EXISTS (
					SELECT 1 FROM transaction_items WHERE transaction_items.transaction_id = transactions.id
				)
		`);
		await queryRunner.query(`
			UPDATE sections SET share_value = 100 WHERE share_type = 'fixed'
		`);
		await queryRunner.query(`
			ALTER TABLE sections DROP COLUMN share_type
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE sections ADD COLUMN share_type share_type NOT NULL DEFAULT 'percent'
		`);
	}
}
