import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateEmailLog1798591000000 implements MigrationInterface {
	name = "CreateEmailLog1798591000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE email_log (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				period_id uuid NOT NULL,
				contact_id uuid NOT NULL,
				recipient text NOT NULL,
				copies text array NOT NULL,
				fingerprint text NOT NULL,
				created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_email_log PRIMARY KEY (id),
				CONSTRAINT fk_email_log_period_id FOREIGN KEY (period_id) REFERENCES periods (id) ON DELETE CASCADE,
				CONSTRAINT fk_email_log_contact_id FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_email_log_period_id ON email_log (period_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_email_log_contact_id_period_id_created_at ON email_log (contact_id, period_id, created_at)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE email_log`);
	}
}
