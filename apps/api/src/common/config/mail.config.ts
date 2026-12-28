import { registerAs } from "@nestjs/config";
import type { SmtpTransportOptions } from "@nestjs/mail";
import { Expose, plainToInstance, Transform, Type } from "class-transformer";
import {
	IsInt,
	IsOptional,
	IsString,
	Max,
	Min,
	validateSync
} from "class-validator";

import { toOptionalString } from "./env.transforms";

const SMTP_TIMEOUTS: SmtpTransportOptions["timeouts"] = {
	connect: "10s",
	greeting: "10s",
	command: "10s",
	data: "30s"
};

const MAILPIT_DEFAULTS = {
	SMTP_HOST: "localhost",
	SMTP_PORT: 1025,
	MAIL_FROM: "Arqueo <arqueo@arqueo.local>"
};

const PROD_DEFAULTS = { SMTP_PORT: 587 };

class MailConfig {
	@Expose()
	@Transform(toOptionalString)
	@IsString()
	@IsOptional()
	SMTP_HOST?: string;

	@Expose()
	@IsInt()
	@Min(1)
	@Max(65_535)
	@Type(() => Number)
	SMTP_PORT: number;

	@Expose()
	@Transform(toOptionalString)
	@IsString()
	@IsOptional()
	SMTP_USER?: string;

	@Expose()
	@Transform(toOptionalString)
	@IsString()
	@IsOptional()
	SMTP_PASSWORD?: string;

	@Expose()
	@Transform(toOptionalString)
	@IsString()
	@IsOptional()
	MAIL_FROM?: string;
}

export default registerAs("mail", () => {
	const defaults =
		process.env.NODE_ENV === "prod" ? PROD_DEFAULTS : MAILPIT_DEFAULTS;
	const config = plainToInstance(
		MailConfig,
		{ ...defaults, ...process.env },
		{ excludeExtraneousValues: true }
	);

	const errors = validateSync(config);
	if (errors.length > 0)
		throw new Error(`Invalid mail env config: ${errors.toString()}`);

	const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } =
		config;
	if (!SMTP_HOST) return { from: MAIL_FROM, smtp: null };

	if (!MAIL_FROM)
		throw new Error(
			"Invalid mail env config: MAIL_FROM is required when SMTP_HOST is set, every email needs a sender"
		);

	if (Boolean(SMTP_USER) !== Boolean(SMTP_PASSWORD))
		throw new Error(
			"Invalid mail env config: SMTP_USER and SMTP_PASSWORD must be set together"
		);

	const smtp: SmtpTransportOptions = {
		host: SMTP_HOST,
		port: SMTP_PORT,
		timeouts: SMTP_TIMEOUTS,
		...(SMTP_USER &&
			SMTP_PASSWORD && { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } })
	};

	return { from: MAIL_FROM, smtp };
});
