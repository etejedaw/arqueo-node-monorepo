import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { registerAs } from "@nestjs/config";
import { Expose, plainToInstance, Transform } from "class-transformer";
import { IsBoolean, IsString, validateSync } from "class-validator";

import { toBoolean, toOptionalString } from "./env.transforms";

const DEFAULT_RELEASES_PATH = "../landing/src/content/releases";

class ReleasesConfig {
	@Expose()
	@Transform(params => toOptionalString(params) ?? DEFAULT_RELEASES_PATH)
	@IsString()
	RELEASES_PATH: string;

	@Expose()
	@Transform(params =>
		toBoolean(process.env.NODE_ENV === "prod")({
			...params,
			value: toOptionalString(params)
		})
	)
	@IsBoolean()
	UPDATE_CHECK: boolean;
}

export default registerAs("releases", () => {
	const config = plainToInstance(ReleasesConfig, process.env, {
		excludeExtraneousValues: true
	});

	const errors = validateSync(config);
	if (errors.length > 0)
		throw new Error(`Invalid releases env config: ${errors.toString()}`);

	const path = resolve(config.RELEASES_PATH);
	if (!existsSync(path))
		throw new Error(
			`Invalid releases env config: RELEASES_PATH must point to the release entries, ${path} does not exist`
		);

	return { path, checksForUpdates: config.UPDATE_CHECK };
});
