import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { UsersModule } from "../users/users.module";
import { ActivityController } from "./activity.controller";
import { SecurityEvent } from "./entities/security-event.entity";
import { SecurityEventsController } from "./security-events.controller";
import { SecurityLogService } from "./security-log.service";

@Module({
	imports: [TypeOrmModule.forFeature([SecurityEvent]), UsersModule],
	controllers: [ActivityController, SecurityEventsController],
	providers: [SecurityLogService],
	exports: [SecurityLogService]
})
export class SecurityLogModule {}
