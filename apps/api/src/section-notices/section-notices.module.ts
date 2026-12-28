import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { SectionNotice } from "./entities/section-notice.entity";
import { SectionNoticesService } from "./section-notices.service";

@Module({
	imports: [TypeOrmModule.forFeature([SectionNotice])],
	providers: [SectionNoticesService],
	exports: [SectionNoticesService]
})
export class SectionNoticesModule {}
