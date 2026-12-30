import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { EmailLogService } from "./email-log.service";
import { LoggedEmail } from "./entities/logged-email.entity";

@Module({
	imports: [TypeOrmModule.forFeature([LoggedEmail])],
	providers: [EmailLogService],
	exports: [EmailLogService]
})
export class EmailLogModule {}
