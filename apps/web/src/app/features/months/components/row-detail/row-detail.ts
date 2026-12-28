import { ChangeDetectionStrategy, Component, computed } from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { UiButton, UiDialog } from "../../../../shared/ui";
import { ItemDatePipe } from "../../../../shared/utils/item-date-pipe";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { monthLabel } from "../../../../shared/utils/month-calendar";
import { injectPrivateMoney } from "../../../../shared/utils/private-money";
import { type RowDetailData, type RowDetailResult } from "./row-detail.model";
import { rowFacts } from "./row-facts";

@Component({
	selector: "app-row-detail",
	imports: [ItemDatePipe, MoneyPipe, UiButton, UiDialog],
	templateUrl: "./row-detail.html",
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class RowDetail {
	private readonly dialogRef = injectDialogRef<
		RowDetailData,
		RowDetailResult
	>();

	private readonly money = injectPrivateMoney();

	protected readonly row = this.dialogRef.data.row;
	protected readonly editable = this.dialogRef.data.editable;
	protected readonly section = this.dialogRef.data.section;
	protected readonly monthLabel = monthLabel(this.dialogRef.data.month);
	protected readonly facts = computed(() =>
		rowFacts(this.dialogRef.data, this.money)
	);

	protected edit() {
		this.dialogRef.close({ edit: true });
	}

	protected dismiss() {
		this.dialogRef.close({ edit: false });
	}
}
