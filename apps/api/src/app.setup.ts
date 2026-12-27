import { VersioningType } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import { NestExpressApplication } from "@nestjs/platform-express";
import compression from "compression";
import cookieParser from "cookie-parser";
import helmet from "helmet";

import appConfig from "./common/config/app.config";
import corsConfig from "./common/config/cors.config";

export function configureApp(app: NestExpressApplication): void {
	const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
	const cors = app.get<ConfigType<typeof corsConfig>>(corsConfig.KEY);

	app.set("trust proxy", config.trustProxy);
	app.use(helmet());
	app.use(compression());
	app.use(cookieParser());
	app.enableCors(cors);
	app.setGlobalPrefix("api");
	app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
}
