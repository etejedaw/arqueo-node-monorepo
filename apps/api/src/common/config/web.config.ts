import { existsSync } from "node:fs";
import type { ServerResponse } from "node:http";
import { join, relative, resolve, sep } from "node:path";

import { registerAs } from "@nestjs/config";
import { ServeStaticModuleOptions } from "@nestjs/serve-static";
import { Expose, plainToInstance, Transform } from "class-transformer";
import { IsOptional, IsString, validateSync } from "class-validator";

import { webCacheControlOf } from "../web/web-cache-control";
import { toOptionalString } from "./env.transforms";

const API_ROUTES = "/api/{*path}";
const DISCOVERY_ROUTES = "/.well-known/{*path}";

class WebConfig {
	@Expose()
	@Transform(toOptionalString)
	@IsOptional()
	@IsString()
	WEB_DIST_PATH?: string;
}

export default registerAs("web", (): ServeStaticModuleOptions[] => {
	const webConfig = plainToInstance(WebConfig, process.env, {
		excludeExtraneousValues: true,
		exposeDefaultValues: true
	});

	const errors = validateSync(webConfig);
	if (errors.length > 0)
		throw new Error(`Invalid web env config: ${errors.toString()}`);

	if (webConfig.WEB_DIST_PATH === undefined) return [];

	const rootPath = resolve(webConfig.WEB_DIST_PATH);
	if (!existsSync(join(rootPath, "index.html")))
		throw new Error(
			`Invalid web env config: WEB_DIST_PATH must point to the Angular build, there is no index.html in ${rootPath}`
		);

	return [
		{
			rootPath,
			exclude: [API_ROUTES, DISCOVERY_ROUTES],
			serveStaticOptions: {
				setHeaders: (res: ServerResponse, filePath: string) => {
					const buildFilePath = relative(rootPath, filePath)
						.split(sep)
						.join("/");
					res.setHeader(
						"Cache-Control",
						webCacheControlOf(buildFilePath)
					);
				}
			}
		}
	];
});
