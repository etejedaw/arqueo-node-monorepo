import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import releasesConfig from "../common/config/releases.config";
import { UsersModule } from "../users/users.module";
import { GithubModule } from "./github/github.module";
import { ReleasesController } from "./releases.controller";
import { ReleasesService } from "./releases.service";
import { UpdatesService } from "./updates.service";

@Module({
	imports: [
		ConfigModule.forFeature(releasesConfig),
		UsersModule,
		GithubModule
	],
	controllers: [ReleasesController],
	providers: [ReleasesService, UpdatesService]
})
export class ReleasesModule {}
