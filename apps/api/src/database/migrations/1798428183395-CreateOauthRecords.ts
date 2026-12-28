import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateOauthRecords1798428183395 implements MigrationInterface {
	name = "CreateOauthRecords1798428183395";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE oauth_records (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				model text NOT NULL,
				key_hash text NOT NULL,
				payload jsonb NOT NULL,
				grant_id text,
				uid text,
				user_id uuid,
				expires_at timestamptz,
				consumed_at timestamptz,
				created_at timestamptz NOT NULL DEFAULT now(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_oauth_records PRIMARY KEY (id),
				CONSTRAINT uq_oauth_records_model_key_hash UNIQUE (model, key_hash),
				CONSTRAINT fk_oauth_records_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_oauth_records_grant_id ON oauth_records (grant_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_oauth_records_uid ON oauth_records (uid)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_oauth_records_user_id ON oauth_records (user_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_oauth_records_expires_at ON oauth_records (expires_at)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE oauth_records`);
	}
}
