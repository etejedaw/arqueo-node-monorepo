import {
	All,
	Controller,
	Get,
	Inject,
	Req,
	Res,
	VERSION_NEUTRAL
} from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import type { Request, Response } from "express";
import { Provider } from "oidc-provider";

import publicUrlConfig from "../common/config/public-url.config";
import {
	forgetPreviousAccount,
	usePublicOrigin
} from "./helpers/oidc-request.helper";
import { OAUTH_METADATA_PATH, OAUTH_PROVIDER } from "./oauth.constants";

@Controller({ version: VERSION_NEUTRAL })
export class OauthController {
	constructor(
		@Inject(OAUTH_PROVIDER) private readonly provider: Provider,
		@Inject(publicUrlConfig.KEY)
		private readonly publicUrl: ConfigType<typeof publicUrlConfig>
	) {}

	@Get(OAUTH_METADATA_PATH)
	async metadata(
		@Req() request: Request,
		@Res() response: Response
	): Promise<void> {
		await this.serve(request, response);
	}

	@All("oauth/*path")
	async handle(
		@Req() request: Request,
		@Res() response: Response
	): Promise<void> {
		await this.serve(request, response);
	}

	private async serve(request: Request, response: Response): Promise<void> {
		usePublicOrigin(request, this.publicUrl.origin);
		forgetPreviousAccount(request);
		await this.provider.callback()(request, response);
	}
}
