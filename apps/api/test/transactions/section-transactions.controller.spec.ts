import { Test } from "@nestjs/testing";

import { PERMISSIONS_KEY } from "../../src/auth/auth.permissions";
import { JwtAuthGuard } from "../../src/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../src/auth/guards/permissions.guard";
import type { AuthUser } from "../../src/auth/interfaces/auth-user.interface";
import { PeriodNotFoundError } from "../../src/periods/periods.errors";
import { PeriodsService } from "../../src/periods/periods.service";
import { SectionTransactionsController } from "../../src/transactions/section-transactions.controller";
import { TransactionsService } from "../../src/transactions/transactions.service";

const USER = { id: "3f1c2a9e-6b1d-4c3e-9a7f-2d5e8b0c4a11" } as AuthUser;
const PERIOD = { id: "8a2d5c10-1f4b-4e7a-b6c3-9d0e2f1a7b55" };
const SECTION_ID = "c4e1a7d2-52b8-4f0c-8a39-6e7d1b2f9c03";

describe("SectionTransactionsController", () => {
	let controller: SectionTransactionsController;
	let periodsService: { findOne: jest.Mock };
	let transactionsService: {
		payAllInSection: jest.Mock;
		reorderSection: jest.Mock;
	};

	beforeEach(async () => {
		periodsService = { findOne: jest.fn().mockResolvedValue(PERIOD) };
		transactionsService = {
			payAllInSection: jest.fn().mockResolvedValue(undefined),
			reorderSection: jest.fn().mockResolvedValue(undefined)
		};

		const moduleRef = await Test.createTestingModule({
			controllers: [SectionTransactionsController],
			providers: [
				{ provide: PeriodsService, useValue: periodsService },
				{ provide: TransactionsService, useValue: transactionsService }
			]
		})
			.overrideGuard(JwtAuthGuard)
			.useValue({ canActivate: () => true })
			.overrideGuard(PermissionsGuard)
			.useValue({ canActivate: () => true })
			.compile();

		controller = moduleRef.get(SectionTransactionsController);
	});

	it("pays the rows of a section of the user's month", async () => {
		await expect(
			controller.payAll(USER, 2026, 9, SECTION_ID, { paid: true })
		).resolves.toBeUndefined();

		expect(periodsService.findOne).toHaveBeenCalledWith(USER.id, 2026, 9);
		expect(transactionsService.payAllInSection).toHaveBeenCalledWith(
			PERIOD.id,
			SECTION_ID
		);
	});

	it("saves the order of the rows of a section", async () => {
		const order = { transactionIds: [SECTION_ID] };

		await expect(
			controller.reorder(USER, 2026, 9, SECTION_ID, order)
		).resolves.toBeUndefined();

		expect(transactionsService.reorderSection).toHaveBeenCalledWith(
			USER.id,
			2026,
			9,
			SECTION_ID,
			order
		);
	});

	it.each(["payAll", "reorder"])(
		"asks for the permission to update transactions in %s",
		method => {
			const handler = Object.getOwnPropertyDescriptor(
				SectionTransactionsController.prototype,
				method
			)?.value as object;

			expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual([
				"transactions:update"
			]);
		}
	);

	it("propagates PeriodNotFoundError without calling the transactions service", async () => {
		periodsService.findOne.mockRejectedValue(
			new PeriodNotFoundError(2026, 9)
		);

		await expect(
			controller.payAll(USER, 2026, 9, SECTION_ID, { paid: true })
		).rejects.toBeInstanceOf(PeriodNotFoundError);
		expect(transactionsService.payAllInSection).not.toHaveBeenCalled();
	});
});
