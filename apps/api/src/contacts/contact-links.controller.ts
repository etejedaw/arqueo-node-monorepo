import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	HttpStatus,
	Param,
	ParseUUIDPipe,
	Put
} from "@nestjs/common";

import { Auth } from "../auth/decorators/auth.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthUser } from "../auth/interfaces/auth-user.interface";
import { Serialize } from "../common/decorators/serialize.decorator";
import { ContactLinksService } from "./contact-links.service";
import { LinkContactDto } from "./dto/link-contact.dto";
import type { ContactLink } from "./interfaces/contact-link.interface";
import { ContactLinkResponse } from "./responses/contact-link.response";

@Controller("contact-links")
export class ContactLinksController {
	constructor(private readonly contactLinksService: ContactLinksService) {}

	@Auth("contact-links:read")
	@Serialize(ContactLinkResponse)
	@Get()
	async findAll(@CurrentUser() user: AuthUser): Promise<ContactLink[]> {
		return await this.contactLinksService.findAll(user.id);
	}

	@Auth("contact-links:update")
	@Serialize(ContactLinkResponse)
	@Put(":contactId")
	async link(
		@CurrentUser() user: AuthUser,
		@Param("contactId", ParseUUIDPipe) contactId: string,
		@Body() { userId }: LinkContactDto
	): Promise<ContactLink> {
		return await this.contactLinksService.link(user.id, contactId, userId);
	}

	@Auth("contact-links:delete")
	@HttpCode(HttpStatus.NO_CONTENT)
	@Delete(":contactId")
	async unlink(
		@CurrentUser() user: AuthUser,
		@Param("contactId", ParseUUIDPipe) contactId: string
	): Promise<void> {
		await this.contactLinksService.unlink(user.id, contactId);
	}
}
