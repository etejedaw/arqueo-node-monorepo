import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
	EntityManager,
	LessThan,
	MoreThan,
	QueryDeepPartialEntity,
	Repository
} from "typeorm";

import { Period } from "./entities/period.entity";
import { isValidPeriod } from "./helpers/period-range.helper";
import {
	InvalidPeriodError,
	PeriodAlreadyExistsError,
	PeriodClosedError,
	PeriodNotFoundError
} from "./periods.errors";

@Injectable()
export class PeriodsService {
	constructor(
		@InjectRepository(Period)
		private readonly periodsRepository: Repository<Period>
	) {}

	async findAll(userId: string): Promise<Period[]> {
		return await this.periodsRepository.find({
			where: { userId },
			order: { year: "ASC", month: "ASC" }
		});
	}

	async findOne(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager = this.periodsRepository.manager
	): Promise<Period> {
		this.assertValid(year, month);
		const period = await manager.findOne(Period, {
			where: { userId, year, month }
		});
		if (!period) throw new PeriodNotFoundError(year, month);
		return period;
	}

	async findOpenForUpdate(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager
	): Promise<Period> {
		const period = await this.lock(
			userId,
			year,
			month,
			manager,
			"pessimistic_write"
		);
		assertIsOpen(period);
		return period;
	}

	async findOpenForShare(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager
	): Promise<Period> {
		const period = await this.lock(
			userId,
			year,
			month,
			manager,
			"pessimistic_read"
		);
		assertIsOpen(period);
		return period;
	}

	async findOneForShare(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager
	): Promise<Period> {
		return await this.lock(
			userId,
			year,
			month,
			manager,
			"pessimistic_read"
		);
	}

	async assertOpen(periodId: string, manager: EntityManager): Promise<void> {
		const period = await manager.findOne(Period, {
			where: { id: periodId },
			lock: { mode: "pessimistic_read" }
		});
		if (period) assertIsOpen(period);
	}

	async close(userId: string, year: number, month: number): Promise<Period> {
		return await this.changeClosedAt(
			userId,
			year,
			month,
			closedAt => closedAt ?? new Date()
		);
	}

	async reopen(userId: string, year: number, month: number): Promise<Period> {
		return await this.changeClosedAt(userId, year, month, () => null);
	}

	async create(
		userId: string,
		year: number,
		month: number,
		manager?: EntityManager
	): Promise<Period> {
		this.assertValid(year, month);
		const repository = this.repositoryFor(manager);
		const period = repository.create({
			userId,
			year,
			month,
			closedAt: null
		});
		const inserted = await this.insertUnlessDuplicated(repository, period);
		if (!inserted) throw new PeriodAlreadyExistsError(year, month);

		return period;
	}

	async findNearest(
		userId: string,
		year: number,
		month: number,
		manager?: EntityManager
	): Promise<Period | null> {
		const repository = this.repositoryFor(manager);
		const previous = await repository.findOne({
			where: [
				{ userId, year: LessThan(year) },
				{ userId, year, month: LessThan(month) }
			],
			order: { year: "DESC", month: "DESC" }
		});
		if (previous) return previous;

		return await repository.findOne({
			where: [
				{ userId, year: MoreThan(year) },
				{ userId, year, month: MoreThan(month) }
			],
			order: { year: "ASC", month: "ASC" }
		});
	}

	async remove(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager
	): Promise<void> {
		const period = await this.findOpenForUpdate(
			userId,
			year,
			month,
			manager
		);
		await manager.delete(Period, { id: period.id });
	}

	private async changeClosedAt(
		userId: string,
		year: number,
		month: number,
		nextClosedAt: (closedAt: Date | null) => Date | null
	): Promise<Period> {
		return await this.periodsRepository.manager.transaction(
			async manager => {
				const period = await this.lock(
					userId,
					year,
					month,
					manager,
					"pessimistic_write"
				);
				period.closedAt = nextClosedAt(period.closedAt);

				return await manager.save(period);
			}
		);
	}

	private async lock(
		userId: string,
		year: number,
		month: number,
		manager: EntityManager,
		mode: "pessimistic_read" | "pessimistic_write"
	): Promise<Period> {
		this.assertValid(year, month);
		const period = await manager.findOne(Period, {
			where: { userId, year, month },
			lock: { mode }
		});
		if (!period) throw new PeriodNotFoundError(year, month);
		return period;
	}

	private async insertUnlessDuplicated(
		repository: Repository<Period>,
		period: Period
	): Promise<boolean> {
		const result = await repository
			.createQueryBuilder()
			.insert()
			.values(period as QueryDeepPartialEntity<Period>)
			.orIgnore()
			.execute();

		return (result.raw as unknown[]).length > 0;
	}

	private repositoryFor(manager?: EntityManager): Repository<Period> {
		return manager ? manager.getRepository(Period) : this.periodsRepository;
	}

	private assertValid(year: number, month: number): void {
		if (!isValidPeriod(year, month)) {
			throw new InvalidPeriodError(year, month);
		}
	}
}

function assertIsOpen({ year, month, closedAt }: Period): void {
	if (closedAt !== null) throw new PeriodClosedError(year, month);
}
