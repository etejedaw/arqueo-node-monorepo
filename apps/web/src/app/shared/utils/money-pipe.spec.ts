import "@testing-library/jest-dom/vitest";

import { ChangeDetectionStrategy, Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular";

import { provideAppLocale } from "../../core/locale/app-locale";
import {
	AMOUNTS_START_HIDDEN,
	AmountsService
} from "../../core/services/amounts";
import {
	AlwaysVisibleMoneyPipe,
	MoneyPipe,
	SignedMoneyPipe
} from "./money-pipe";

@Component({
	imports: [AlwaysVisibleMoneyPipe, MoneyPipe, SignedMoneyPipe],
	template: `
		<p data-testid="money">{{ -15000 | money }}</p>
		<p data-testid="signed">{{ 15000 | signedMoney: "income" }}</p>
		<p data-testid="visible">{{ 15000 | alwaysVisibleMoney }}</p>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush
})
class Amounts {}

describe("money pipes", () => {
	it("hide the figure, its length and its sign until the amounts are shown", async () => {
		const { fixture } = await render(Amounts, {
			providers: [
				provideAppLocale(),
				{ provide: AMOUNTS_START_HIDDEN, useValue: true }
			]
		});
		expect(screen.getByTestId("money")).toHaveTextContent(/^\$ •••••$/);
		expect(screen.getByTestId("signed")).toHaveTextContent(/^\$ •••••$/);
		expect(screen.getByTestId("visible")).toHaveTextContent("$15.000");

		TestBed.inject(AmountsService).toggle();
		await fixture.whenStable();

		expect(screen.getByTestId("money")).toHaveTextContent("−$15.000");
		expect(screen.getByTestId("signed")).toHaveTextContent("+$15.000");
	});
});
