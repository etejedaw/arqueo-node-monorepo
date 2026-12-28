import { Module, VERSION_NEUTRAL } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { ConfigModule } from "@nestjs/config";
import { McpModule as McpServerModule } from "@nestjs/mcp";

import { AdjustmentsModule } from "../adjustments/adjustments.module";
import publicUrlConfig from "../common/config/public-url.config";
import { ContactSummariesModule } from "../contact-summaries/contact-summaries.module";
import { ContactsModule } from "../contacts/contacts.module";
import { MonthsModule } from "../months/months.module";
import { OAUTH_SCOPES } from "../oauth/oauth.constants";
import { OauthModule } from "../oauth/oauth.module";
import { OauthService } from "../oauth/oauth.service";
import { PeriodsModule } from "../periods/periods.module";
import { SectionsModule } from "../sections/sections.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { LedgerTools } from "./ledger.tools";
import {
	MCP_INSTRUCTIONS,
	MCP_SERVER_NAME,
	MCP_SERVER_TITLE,
	MCP_SERVER_VERSION
} from "./mcp.constants";
import { OauthTokenVerifier } from "./mcp-token.verifier";
import { ReadTools } from "./read.tools";
import { TransactionTools } from "./transaction.tools";

@Module({
	imports: [
		McpServerModule.forRootAsync({
			endpointVersion: VERSION_NEUTRAL,
			imports: [ConfigModule.forFeature(publicUrlConfig), OauthModule],
			inject: [publicUrlConfig.KEY, OauthService],
			useFactory: (
				{ origin, mcpUrl }: ConfigType<typeof publicUrlConfig>,
				oauthService: OauthService
			) => ({
				name: MCP_SERVER_NAME,
				title: MCP_SERVER_TITLE,
				version: MCP_SERVER_VERSION,
				instructions: MCP_INSTRUCTIONS,
				auth: {
					verifier: new OauthTokenVerifier(oauthService),
					resource: mcpUrl,
					authorizationServers: [origin],
					scopesSupported: [...OAUTH_SCOPES],
					resourceName: MCP_SERVER_TITLE
				}
			})
		}),
		PeriodsModule,
		MonthsModule,
		SectionsModule,
		TransactionsModule,
		ContactsModule,
		ContactSummariesModule,
		AdjustmentsModule
	],
	providers: [ReadTools, LedgerTools, TransactionTools]
})
export class McpModule {}
