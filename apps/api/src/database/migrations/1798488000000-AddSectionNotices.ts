import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSectionNotices1798488000000 implements MigrationInterface {
	name = "AddSectionNotices1798488000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE sections ADD notify_contact boolean NOT NULL DEFAULT false
		`);
		await queryRunner.query(`
			CREATE TABLE section_notices (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				section_id uuid NOT NULL,
				contact_id uuid NOT NULL,
				rows_before jsonb NOT NULL,
				reaches_following boolean NOT NULL DEFAULT false,
				attempts integer NOT NULL DEFAULT 0,
				send_at timestamptz NOT NULL,
				created_at timestamptz NOT NULL DEFAULT now(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_section_notices PRIMARY KEY (id),
				CONSTRAINT uq_section_notices_section_id UNIQUE (section_id),
				CONSTRAINT fk_section_notices_section_id FOREIGN KEY (section_id) REFERENCES sections (id) ON DELETE CASCADE,
				CONSTRAINT fk_section_notices_contact_id FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_section_notices_contact_id ON section_notices (contact_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_section_notices_send_at ON section_notices (send_at)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE section_notices`);
		await queryRunner.query(`
			ALTER TABLE sections DROP COLUMN notify_contact
		`);
	}
}
