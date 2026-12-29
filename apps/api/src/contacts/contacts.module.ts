import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";

import { UsersModule } from "../users/users.module";
import { ContactLinksController } from "./contact-links.controller";
import { ContactLinksService } from "./contact-links.service";
import { ContactsController } from "./contacts.controller";
import { ContactsErrorsFilter } from "./contacts.errors";
import { ContactsService } from "./contacts.service";
import { Contact } from "./entities/contact.entity";

@Module({
	imports: [TypeOrmModule.forFeature([Contact]), UsersModule],
	controllers: [ContactsController, ContactLinksController],
	providers: [
		ContactsService,
		ContactLinksService,
		{ provide: APP_FILTER, useClass: ContactsErrorsFilter }
	],
	exports: [ContactsService, ContactLinksService]
})
export class ContactsModule {}
