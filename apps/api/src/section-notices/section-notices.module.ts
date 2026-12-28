import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";

import sectionNoticesConfig from "../common/config/section-notices.config";
import { SectionNotice } from "./entities/section-notice.entity";
import { SectionNoticesService } from "./section-notices.service";

@Module({
	imports: [
		TypeOrmModule.forFeature([SectionNotice]),
		ConfigModule.forFeature(sectionNoticesConfig)
	],
	providers: [SectionNoticesService],
	exports: [SectionNoticesService]
})
export class SectionNoticesModule {}
