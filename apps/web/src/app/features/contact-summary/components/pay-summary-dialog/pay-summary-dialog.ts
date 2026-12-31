import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { injectDialogRef } from "ng-primitives/dialog";

import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiButton, UiDialog } from "../../../../shared/ui";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { ContactSummaryService } from "../../contact-summary";
import { formatEventDay } from "../../event-day";
import { type PaymentChoice } from "../../payment-choices.model";
import {
	type PaySummaryData,
	type PaySummaryResult
} from "./pay-summary-dialog.model";

const SUMMARY_CHANGED_STATUSES = [404, 409];
const PAY_FAILED_MESSAGE = "No se pudo registrar el pago. Inténtalo de nuevo.";

@Component({
	selector: "app-pay-summary-dialog",
	imports: [MoneyPipe, UiButton, UiDialog],
	template: `
		<ui-dialog
			heading="Marcar como pagado"
			icon="task_alt"
			size="sm"
			[subheading]="
				contact.name +
				' cubrió su parte. Es solo una marca: no se suma a tus ingresos.'
			"
			[dismissible]="!isSaving()"
			(closed)="dismiss()"
		>
			<form id="pay-summary-form" (submit)="onSubmit($event)">
				@if (choices.length > 1) {
					<fieldset class="m-0 grid min-w-0 gap-2 border-0 p-0">
						<legend class="mb-2 p-0 text-sm font-medium text-fg">
							El resumen cambió y hay más de una versión. ¿Cuál
							pagó?
						</legend>
						@for (choice of choices; track choice.revision) {
							<label
								class="grid min-h-[60px] cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-card border border-line-hover px-4 py-3 transition hover:bg-surface-hover has-checked:border-brand has-checked:bg-brand-subtle has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
							>
								<input
									type="radio"
									name="paid-summary"
									class="m-0 size-[18px] cursor-pointer appearance-none rounded-full border border-(--control-edge) bg-surface outline-none checked:border-[5px] checked:border-brand"
									[value]="choice.revision"
									[checked]="choice === selected()"
									(change)="selected.set(choice)"
								/>
								<span class="min-w-0">
									<span
										class="block text-row font-medium text-fg"
										>{{ nameOf(choice) }}</span
									>{{ " "
									}}<span
										class="block text-xs text-fg-secondary"
										>{{ detailOf(choice) }}</span
									> </span
								>{{ " "
								}}<span
									class="text-row font-semibold text-fg tabular-nums whitespace-nowrap"
									>{{ choice.total | money }}</span
								>
							</label>
						}
					</fieldset>
				} @else {
					<p
						class="m-0 flex min-h-[60px] items-center justify-between gap-3 rounded-card bg-tint px-4 py-3"
					>
						<span class="min-w-0">
							<span class="block text-row font-medium text-fg">{{
								nameOf(selected())
							}}</span
							>{{ " "
							}}<span class="block text-xs text-fg-secondary">{{
								detailOf(selected())
							}}</span> </span
						>{{ " "
						}}<span
							class="text-row font-semibold text-fg tabular-nums whitespace-nowrap"
							>{{ selected().total | money }}</span
						>
					</p>
				}
				@if (payment.status !== "unpaid") {
					<p
						class="m-0 mt-3 text-sm text-fg-secondary"
						aria-live="polite"
					>
						Ya pagó {{ payment.paid | money }}.
						@if (selected().isCurrent) {
							Se registrará la diferencia:
							{{ payment.pending | money }}.
						} @else {
							Se registrará solo la diferencia.
						}
					</p>
				}
			</form>

			<ng-container dialogFooter>
				<button
					uiButton
					variant="ghost"
					type="button"
					(click)="dismiss()"
				>
					Cancelar
				</button>
				<button
					uiButton
					type="submit"
					form="pay-summary-form"
					[attr.aria-busy]="isSaving() || null"
				>
					{{ submitLabel() }}
				</button>
			</ng-container>
		</ui-dialog>
	`,
	host: { class: "contents" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaySummaryDialog {
	private readonly dialogRef = injectDialogRef<
		PaySummaryData,
		PaySummaryResult
	>();
	private readonly summaryService = inject(ContactSummaryService);
	private readonly toast = inject(ToastService);

	protected readonly contact = this.dialogRef.data.contact;
	protected readonly payment = this.dialogRef.data.payment;
	protected readonly choices = this.dialogRef.data.choices;
	protected readonly selected = signal(
		this.choices.find(({ isLastSent }) => isLastSent) ?? this.choices[0]
	);
	protected readonly isSaving = signal(false);
	protected readonly submitLabel = computed(() =>
		this.isSaving() ? "Guardando…" : "Marcar como pagado"
	);

	protected nameOf({ isCurrent, version }: PaymentChoice): string {
		return isCurrent || !version
			? "Resumen actual"
			: `Versión ${version.number}`;
	}

	protected detailOf({ isCurrent, version }: PaymentChoice): string {
		if (!version) {
			return "Como está ahora";
		}
		const day = formatEventDay(version.moment);
		if (isCurrent) {
			return `Versión ${version.number}, ${version.wasSent ? "enviada" : "guardada"} el ${day}`;
		}
		return `${version.wasSent ? "Enviada" : "Guardada"} el ${day}`;
	}

	protected onSubmit(event: Event) {
		event.preventDefault();
		if (this.isSaving()) {
			return;
		}
		this.isSaving.set(true);
		this.summaryService
			.markAsPaid(
				this.dialogRef.data.month,
				this.contact.id,
				this.selected().revision
			)
			.subscribe({
				next: ({ versionNumber }) => {
					this.toast.success(
						`Marcamos la versión ${versionNumber} como pagada.`
					);
					this.dialogRef.close({ isOutdated: true });
				},
				error: (error: unknown) => {
					this.isSaving.set(false);
					reportHttpFailure(this.toast, error, PAY_FAILED_MESSAGE);
					if (
						error instanceof HttpErrorResponse &&
						SUMMARY_CHANGED_STATUSES.includes(error.status)
					) {
						this.dialogRef.close({ isOutdated: true });
					}
				}
			});
	}

	protected dismiss() {
		if (!this.isSaving()) {
			this.dialogRef.close({ isOutdated: false });
		}
	}
}
