import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSessionExpiresAtToRefreshTokens1798354275825 implements MigrationInterface {
	name = "AddSessionExpiresAtToRefreshTokens1798354275825";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			DELETE FROM refresh_tokens
		`);
		await queryRunner.query(`
			ALTER TABLE refresh_tokens ADD session_expires_at timestamptz NOT NULL
		`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			ALTER TABLE refresh_tokens DROP COLUMN session_expires_at
		`);
	}
}
