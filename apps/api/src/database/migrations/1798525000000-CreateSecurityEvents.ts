import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSecurityEvents1798525000000 implements MigrationInterface {
	name = "CreateSecurityEvents1798525000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TYPE security_event_type AS ENUM (
				'login_succeeded',
				'login_failed',
				'login_locked',
				'refresh_token_reused',
				'password_changed',
				'session_closed',
				'other_sessions_closed',
				'all_sessions_closed',
				'app_connected',
				'app_disconnected',
				'user_created',
				'user_updated',
				'password_reset',
				'user_deactivated',
				'user_reactivated',
				'user_deleted'
			)
		`);
		await queryRunner.query(`
			CREATE TABLE security_events (
				id uuid NOT NULL DEFAULT gen_random_uuid(),
				type security_event_type NOT NULL,
				user_id uuid,
				actor_id uuid,
				email text,
				ip text,
				user_agent text,
				app_name text,
				app_host text,
				changed_fields text array,
				created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
				updated_at timestamptz NOT NULL DEFAULT now(),
				CONSTRAINT pk_security_events PRIMARY KEY (id),
				CONSTRAINT fk_security_events_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
				CONSTRAINT fk_security_events_actor_id FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
			)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_security_events_created_at_id ON security_events (created_at, id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_security_events_user_id_created_at_id ON security_events (user_id, created_at, id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_security_events_actor_id ON security_events (actor_id)
		`);
		await queryRunner.query(`
			CREATE INDEX idx_security_events_email ON security_events (email)
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE security_events`);
		await queryRunner.query(`DROP TYPE security_event_type`);
	}
}
