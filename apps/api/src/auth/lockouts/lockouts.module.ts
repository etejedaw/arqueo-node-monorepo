import { Module } from "@nestjs/common";

import { LockoutsService } from "./lockouts.service";

@Module({
	providers: [LockoutsService],
	exports: [LockoutsService]
})
export class LockoutsModule {}
