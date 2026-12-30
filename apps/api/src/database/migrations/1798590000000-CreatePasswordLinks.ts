import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePasswordLinks1798590000000 implements MigrationInterface {
	name = "CreatePasswordLinks1798590000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TYPE password_link_kind AS ENUM ('recovery', 'reset')
		`);
		await queryRunner.query(`
			CREATE TABLE password_links (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				user_id uuid NOT NULL,
				kind password_link_kind NOT NULL,
				token_hash text NOT NULL,
				expires_at timestamptz NOT NULL,
				created_at timestamptz NOT NULL DEFAULT now(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_password_links PRIMARY KEY (id),
				CONSTRAINT uq_password_links_token_hash UNIQUE (token_hash),
				CONSTRAINT fk_password_links_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_password_links_user_id ON password_links (user_id)
		`);
		await queryRunner.query(`
			ALTER TYPE security_event_type ADD VALUE IF NOT EXISTS 'password_link_requested' AFTER 'password_changed'
		`);
		await queryRunner.query(`
			ALTER TYPE security_event_type ADD VALUE IF NOT EXISTS 'password_recovered' AFTER 'password_link_requested'
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE password_links`);
		await queryRunner.query(`DROP TYPE password_link_kind`);
	}
}
