import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSummaryVersions1798756356061 implements MigrationInterface {
	name = "CreateSummaryVersions1798756356061";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE summary_versions (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				period_id uuid NOT NULL,
				contact_id uuid NOT NULL,
				number integer NOT NULL,
				fingerprint text NOT NULL,
				total bigint NOT NULL,
				content jsonb NOT NULL,
				created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_summary_versions PRIMARY KEY (id),
				CONSTRAINT uq_summary_versions_period_id_contact_id_number UNIQUE (period_id, contact_id, number),
				CONSTRAINT uq_summary_versions_period_id_contact_id_fingerprint UNIQUE (period_id, contact_id, fingerprint),
				CONSTRAINT fk_summary_versions_period_id FOREIGN KEY (period_id) REFERENCES periods (id) ON DELETE CASCADE,
				CONSTRAINT fk_summary_versions_contact_id FOREIGN KEY (contact_id) REFERENCES contacts (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_summary_versions_contact_id ON summary_versions (contact_id)
		`);
		await queryRunner.query(`
			CREATE TABLE summary_payments (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				period_id uuid NOT NULL,
				contact_id uuid NOT NULL,
				version_id uuid NOT NULL,
				amount bigint NOT NULL,
				created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_summary_payments PRIMARY KEY (id),
				CONSTRAINT fk_summary_payments_period_id FOREIGN KEY (period_id) REFERENCES periods (id) ON DELETE CASCADE,
				CONSTRAINT fk_summary_payments_contact_id FOREIGN KEY (contact_id) REFERENCES contacts (id) DEFERRABLE INITIALLY DEFERRED,
				CONSTRAINT fk_summary_payments_version_id FOREIGN KEY (version_id) REFERENCES summary_versions (id) DEFERRABLE INITIALLY DEFERRED
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_summary_payments_period_id_contact_id_created_at ON summary_payments (period_id, contact_id, created_at)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_summary_payments_contact_id ON summary_payments (contact_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_summary_payments_version_id ON summary_payments (version_id)
		`);
		await queryRunner.query(`
			ALTER TABLE email_log
				ADD version_id uuid,
				ADD CONSTRAINT fk_email_log_version_id FOREIGN KEY (version_id) REFERENCES summary_versions (id) ON DELETE CASCADE
		`);
		await queryRunner.query(`
			CREATE INDEX idx_email_log_version_id ON email_log (version_id)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE email_log DROP COLUMN version_id`);
		await queryRunner.query(`DROP TABLE summary_payments`);
		await queryRunner.query(`DROP TABLE summary_versions`);
	}
}
