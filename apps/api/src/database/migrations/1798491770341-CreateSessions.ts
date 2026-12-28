import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSessions1798491770341 implements MigrationInterface {
	name = "CreateSessions1798491770341";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE sessions (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				user_id uuid NOT NULL,
				user_agent text,
				last_used_at timestamptz NOT NULL,
				authenticated_at timestamptz NOT NULL DEFAULT now(),
				expires_at timestamptz NOT NULL,
				created_at timestamptz NOT NULL DEFAULT now(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_sessions PRIMARY KEY (id),
				CONSTRAINT fk_sessions_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_sessions_user_id ON sessions (user_id)
		`);
		await queryRunner.query(`
			INSERT INTO sessions (user_id, last_used_at, authenticated_at, expires_at, created_at)
			SELECT user_id, max(created_at), max(created_at), session_expires_at, min(created_at)
			FROM refresh_tokens
			GROUP BY user_id, session_expires_at
		`);
		await queryRunner.query(`
			ALTER TABLE refresh_tokens ADD session_id uuid
		`);
		await queryRunner.query(`
			UPDATE refresh_tokens
			SET session_id = sessions.id
			FROM sessions
			WHERE sessions.user_id = refresh_tokens.user_id AND sessions.expires_at = refresh_tokens.session_expires_at
		`);
		await queryRunner.query(`
			ALTER TABLE refresh_tokens
				ALTER COLUMN session_id SET NOT NULL,
				ADD CONSTRAINT fk_refresh_tokens_session_id FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE CASCADE,
				DROP COLUMN user_id,
				DROP COLUMN session_expires_at
		`);
		await queryRunner.query(`
			CREATE INDEX idx_refresh_tokens_session_id ON refresh_tokens (session_id)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE refresh_tokens
				ADD user_id uuid,
				ADD session_expires_at timestamptz
		`);
		await queryRunner.query(`
			UPDATE refresh_tokens
			SET user_id = sessions.user_id, session_expires_at = sessions.expires_at
			FROM sessions
			WHERE sessions.id = refresh_tokens.session_id
		`);
		await queryRunner.query(`
			ALTER TABLE refresh_tokens
				ALTER COLUMN user_id SET NOT NULL,
				ALTER COLUMN session_expires_at SET NOT NULL,
				ADD CONSTRAINT fk_refresh_tokens_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
				DROP COLUMN session_id
		`);
		await queryRunner.query(`
			CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id)
		`);
		await queryRunner.query(`DROP TABLE sessions`);
	}
}
