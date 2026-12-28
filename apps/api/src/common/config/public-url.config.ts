import { registerAs } from "@nestjs/config";
import { Expose, plainToInstance } from "class-transformer";
import { IsString, IsUrl, validateSync } from "class-validator";

const DEFAULT_PUBLIC_URL = "http://localhost:4200";

class PublicUrlConfig {
	@Expose()
	@IsUrl({
		protocols: ["http", "https"],
		require_protocol: true,
		require_tld: false
	})
	@IsString()
	PUBLIC_URL = DEFAULT_PUBLIC_URL;

	@Expose()
	NODE_ENV?: string;
}

export default registerAs("publicUrl", () => {
	const config = plainToInstance(PublicUrlConfig, process.env, {
		excludeExtraneousValues: true,
		exposeDefaultValues: true
	});

	const errors = validateSync(config);
	if (errors.length > 0)
		throw new Error(`Invalid public URL env config: ${errors.toString()}`);

	const { origin, protocol } = new URL(config.PUBLIC_URL);
	if (config.PUBLIC_URL !== origin)
		throw new Error(
			`Invalid public URL env config: PUBLIC_URL must be only the origin, without a path or a trailing slash, like ${origin}`
		);

	if (
		config.NODE_ENV === "prod" &&
		config.PUBLIC_URL !== DEFAULT_PUBLIC_URL &&
		protocol !== "https:"
	)
		throw new Error(
			"Invalid public URL env config: PUBLIC_URL must use https when NODE_ENV is prod, OAuth tokens travel through it"
		);

	return { origin, mcpUrl: `${origin}/api/mcp` };
});
