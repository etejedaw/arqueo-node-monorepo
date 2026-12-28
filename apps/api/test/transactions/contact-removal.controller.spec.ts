import { Test } from "@nestjs/testing";

import { PERMISSIONS_KEY } from "../../src/auth/auth.permissions";
import { JwtAuthGuard } from "../../src/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../src/auth/guards/permissions.guard";
import type { AuthUser } from "../../src/auth/interfaces/auth-user.interface";
import { ContactRemovalController } from "../../src/transactions/contact-removal.controller";
import { TransactionsService } from "../../src/transactions/transactions.service";

const USER = { id: "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11" } as AuthUser;
const CONTACT_ID = "c4e1a7d2-52b8-4f0c-8a39-6e7d1b2f9c03";

describe("ContactRemovalController", () => {
	it("removes a contact of the user with its permission", async () => {
		const transactionsService = {
			removeContact: jest.fn().mockResolvedValue(undefined)
		};
		const moduleRef = await Test.createTestingModule({
			controllers: [ContactRemovalController],
			providers: [
				{ provide: TransactionsService, useValue: transactionsService }
			]
		})
			.overrideGuard(JwtAuthGuard)
			.useValue({ canActivate: () => true })
			.overrideGuard(PermissionsGuard)
			.useValue({ canActivate: () => true })
			.compile();
		const controller = moduleRef.get(ContactRemovalController);

		await expect(
			controller.remove(USER, CONTACT_ID)
		).resolves.toBeUndefined();

		expect(transactionsService.removeContact).toHaveBeenCalledWith(
			USER.id,
			CONTACT_ID
		);
		expect(
			Reflect.getMetadata(
				PERMISSIONS_KEY,
				Object.getOwnPropertyDescriptor(
					ContactRemovalController.prototype,
					"remove"
				)?.value as object
			)
		).toEqual(["contacts:delete"]);
	});
});
