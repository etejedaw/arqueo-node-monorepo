import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { injectDialogRef } from "ng-primitives/dialog";

import { UiAlert, UiButton, UiDialog, UiSkeleton } from "../../../../shared/ui";
import {
	MoneyPipe,
	SignedMoneyPipe
} from "../../../../shared/utils/money-pipe";
import { ContactSummaryService } from "../../contact-summary";
import { formatEventDay } from "../../event-day";
import { isNotFound } from "../../load-problem";
import { AdjustmentLine } from "../adjustment-line/adjustment-line";
import { SummaryGroup } from "../summary-group/summary-group";
import { SummaryLine } from "../summary-line/summary-line";
import { type VersionData } from "./version-dialog.model";

@Component({
	selector: "app-version-dialog",
	imports: [
		AdjustmentLine,
		MoneyPipe,
		SignedMoneyPipe,
		SummaryGroup,
		SummaryLine,
		UiAlert,
		UiButton,
		UiDialog,
		UiSkeleton
	],
	template: `
		<ui-dialog
			[heading]="'Versión ' + number"
			[subheading]="subheading()"
			icon="history"
			(closed)="close()"
		>
			@if (version.hasValue()) {
				@let saved = version.value();
				<div class="grid gap-9">
					@if (saved.shared.lines.length > 0) {
						<app-summary-group
							heading="Compartido"
							hint="Su parte de lo compartido."
							[subtotal]="saved.shared.subtotal | money"
						>
							<ul class="m-0 list-none p-0">
								@for (
									line of saved.shared.lines;
									track line.transactionId
								) {
									<li class="border-t border-line">
										<app-summary-line
											[line]="line"
											[note]="
												line.sectionType === 'income'
													? 'su parte de una entrada que recibí'
													: ''
											"
										/>
									</li>
								}
							</ul>
						</app-summary-group>
					}
					@if (saved.owed.lines.length > 0) {
						<app-summary-group
							heading="Me debe"
							hint="Deudas y cuotas a su nombre."
							[subtotal]="saved.owed.subtotal | money"
						>
							<ul class="m-0 list-none p-0">
								@for (
									line of saved.owed.lines;
									track line.transactionId
								) {
									<li class="border-t border-line">
										<app-summary-line [line]="line" />
									</li>
								}
							</ul>
						</app-summary-group>
					}
					@if (saved.adjustments.lines.length > 0) {
						<app-summary-group
							heading="Ajustes"
							hint="Montos a mano que suman o restan al total."
							[subtotal]="
								saved.adjustments.subtotal
									| signedMoney: 'income'
							"
						>
							<ul class="m-0 list-none p-0">
								@for (
									adjustment of saved.adjustments.lines;
									track adjustment.id
								) {
									<li class="border-t border-line">
										<app-adjustment-line
											[adjustment]="adjustment"
											[editable]="false"
										/>
									</li>
								}
							</ul>
						</app-summary-group>
					}
					<p
						class="m-0 flex items-baseline justify-between gap-3 border-t border-line pt-5"
					>
						<span class="text-row font-semibold text-fg"
							>Total de esta versión</span
						>{{ " "
						}}<span
							class="font-display text-2xl font-semibold tracking-[-0.02em] text-fg tabular-nums whitespace-nowrap"
							>{{ saved.total | money }}</span
						>
					</p>
				</div>
			} @else if (version.error()) {
				<ui-alert>{{
					isMissing()
						? "Esta versión ya no existe."
						: "No pudimos cargar esta versión."
				}}</ui-alert>
			} @else {
				<div aria-hidden="true" class="grid gap-4">
					<ui-skeleton class="h-6 w-44" />
					<ui-skeleton variant="text" class="w-full" />
					<ui-skeleton variant="text" class="w-full" />
					<ui-skeleton class="h-[60px] w-full" />
				</div>
				<p class="sr-only" role="status">Cargando la versión</p>
			}

			<ng-container dialogFooter>
				@if (version.error() && !isMissing()) {
					<button uiButton type="button" (click)="version.reload()">
						Reintentar
					</button>
				}
				<button
					uiButton
					variant="secondary"
					type="button"
					(click)="close()"
				>
					Cerrar
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class VersionDialog {
	private readonly dialogRef = injectDialogRef<VersionData>();
	private readonly summaryService = inject(ContactSummaryService);

	protected readonly number = this.dialogRef.data.number;
	protected readonly version = rxResource({
		stream: () => {
			const { month, contactId, number } = this.dialogRef.data;
			return this.summaryService.version(month, contactId, number);
		}
	});
	protected readonly isMissing = computed(() =>
		isNotFound(this.version.error())
	);
	protected readonly subheading = computed(() => {
		if (!this.version.hasValue()) {
			return null;
		}
		const { contactName, createdAt } = this.version.value();
		return `El resumen de ${contactName}, guardado el ${formatEventDay(createdAt)}.`;
	});

	protected close() {
		this.dialogRef.close();
	}
}
