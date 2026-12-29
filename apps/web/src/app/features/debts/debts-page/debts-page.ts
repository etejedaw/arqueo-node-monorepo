import {
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	inject
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { Router } from "@angular/router";

import { DebtsService } from "../../../core/services/debts";
import { UiButton, UiEmptyState, UiSkeleton } from "../../../shared/ui";
import { CreditorRow } from "../components/creditor-row/creditor-row";
import { creditorUrl } from "../debts-route";

@Component({
	selector: "app-debts-page",
	imports: [CreditorRow, UiButton, UiEmptyState, UiSkeleton],
	templateUrl: "./debts-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class DebtsPage {
	private readonly debts = inject(DebtsService);
	private readonly router = inject(Router);

	protected readonly skeletonRows = [0, 1];
	protected readonly creditors = rxResource({
		stream: () => this.debts.loadCreditors()
	});
	private readonly onlyCreditor = computed(() => {
		const creditors = this.creditors.hasValue()
			? this.creditors.value()
			: [];
		return creditors.length === 1 ? creditors[0] : null;
	});
	protected readonly people = computed(() =>
		this.creditors.hasValue() && !this.onlyCreditor()
			? this.creditors.value()
			: null
	);

	constructor() {
		effect(() => {
			const only = this.onlyCreditor();
			if (only) {
				this.router.navigateByUrl(creditorUrl(only.id), {
					replaceUrl: true
				});
			}
		});
	}

	protected retry() {
		this.creditors.reload();
	}
}
