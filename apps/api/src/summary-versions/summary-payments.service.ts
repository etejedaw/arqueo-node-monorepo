import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";

import { SummaryPayment } from "./entities/summary-payment.entity";
import { paymentStateOf, pendingAmount } from "./helpers/payment-state.helper";
import type { ContactMonth } from "./interfaces/contact-month.interface";
import type { ContactTotal } from "./interfaces/contact-total.interface";
import type { PaymentState } from "./interfaces/payment-state.interface";
import {
	PaymentNotFoundError,
	PaymentNotLatestError,
	SummaryAlreadyPaidError
} from "./summary-versions.errors";
import type { SummaryVersionHeader } from "./types/summary-version-header.type";

@Injectable()
export class SummaryPaymentsService {
	async findAll(
		manager: EntityManager,
		{ periodId, contactId }: ContactMonth
	): Promise<SummaryPayment[]> {
		return await manager.find(SummaryPayment, {
			select: {
				id: true,
				amount: true,
				createdAt: true,
				version: { id: true, number: true }
			},
			relations: { version: true },
			where: { periodId, contactId },
			order: { createdAt: "DESC", id: "DESC" }
		});
	}

	async findStates(
		manager: EntityManager,
		periodId: string,
		totals: ContactTotal[]
	): Promise<PaymentState[]> {
		const paidByContact = await this.sumByContact(manager, periodId);

		return totals.map(({ contactId, total }) =>
			paymentStateOf(total, paidByContact.get(contactId))
		);
	}

	async pay(
		manager: EntityManager,
		{ periodId, contactId }: ContactMonth,
		version: SummaryVersionHeader
	): Promise<SummaryPayment> {
		const paid = await manager.sum(SummaryPayment, "amount", {
			periodId,
			contactId
		});
		const amount = pendingAmount(version.total, paid ?? 0);
		if (amount === 0) throw new SummaryAlreadyPaidError();

		return await manager.save(
			manager.create(SummaryPayment, {
				periodId,
				contactId,
				versionId: version.id,
				amount
			})
		);
	}

	async undo(
		manager: EntityManager,
		contactMonth: ContactMonth,
		paymentId: string
	): Promise<void> {
		const payments = await this.findAll(manager, contactMonth);
		if (!payments.some(({ id }) => id === paymentId))
			throw new PaymentNotFoundError(paymentId);
		if (payments[0].id !== paymentId)
			throw new PaymentNotLatestError(paymentId);

		await manager.delete(SummaryPayment, { id: paymentId });
	}

	private async sumByContact(
		manager: EntityManager,
		periodId: string
	): Promise<Map<string, number>> {
		const sums = await manager
			.createQueryBuilder(SummaryPayment, "payment")
			.select("payment.contactId", "contactId")
			.addSelect("SUM(payment.amount)", "paid")
			.where("payment.periodId = :periodId", { periodId })
			.groupBy("payment.contactId")
			.getRawMany<{ contactId: string; paid: string }>();

		return new Map(
			sums.map(({ contactId, paid }) => [contactId, Number(paid)])
		);
	}
}
