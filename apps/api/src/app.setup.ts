import { VersioningType } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import compression from "compression";
import cookieParser from "cookie-parser";
import { json, RequestHandler } from "express";
import helmet from "helmet";

import appConfig from "./common/config/app.config";
import corsConfig from "./common/config/cors.config";
import {
	OAUTH_METADATA_PATH,
	OAUTH_PROVIDER_PATH
} from "./oauth/oauth.constants";

export function configureApp(app: NestExpressApplication): void {
	const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
	const cors = app.get<ConfigType<typeof corsConfig>>(corsConfig.KEY);

	app.set("trust proxy", config.trustProxy);
	app.use(helmet());
	app.use(compression());
	app.use(cookieParser());
	app.enableCors(cors);
	app.use(parseJsonOutsideOauthProvider());
	app.setGlobalPrefix("api", { exclude: [OAUTH_METADATA_PATH] });
	app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
}

function parseJsonOutsideOauthProvider(): RequestHandler {
	const parseJson = json();

	return (request, response, next) => {
		if (request.path.toLowerCase().startsWith(OAUTH_PROVIDER_PATH)) next();
		else parseJson(request, response, next);
	};
}
