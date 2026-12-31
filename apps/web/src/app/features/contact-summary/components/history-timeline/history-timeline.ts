import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	output,
	viewChild
} from "@angular/core";

import {
	type SummaryHistory,
	type SummaryHistoryEmail,
	type SummaryHistoryPayment
} from "../../../../core/models";
import { UiButton } from "../../../../shared/ui";
import { MoneyPipe } from "../../../../shared/utils/money-pipe";
import { formatEventDay } from "../../event-day";
import { historyEntries } from "../../history-entries";
import { type HistoryEntry } from "../../history-entries.model";

const ENTRY_ICONS: Record<HistoryEntry["kind"], string> = {
	email: "mail",
	payment: "payments",
	version: "bookmark_border"
};

@Component({
	selector: "app-history-timeline",
	imports: [MoneyPipe, UiButton],
	template: `
		<section
			aria-labelledby="summary-history-heading"
			class="rounded-page border border-line-hover bg-surface px-[18px] py-7 shadow-card sm:px-8 min-[900px]:px-12 min-[900px]:py-11"
		>
			<h2
				#heading
				id="summary-history-heading"
				tabindex="-1"
				class="m-0 font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-fg outline-none"
			>
				Historial
			</h2>
			<p class="m-0 mt-1 text-xs text-fg-muted">
				Lo que se envió, se guardó y se marcó como pagado.
			</p>
			<ol class="m-0 mt-4 list-none p-0">
				@for (entry of entries(); track entry.id) {
					<li
						class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 border-t border-line py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
					>
						<span
							aria-hidden="true"
							class="grid size-9 place-items-center self-start rounded-full bg-tint text-fg-secondary"
						>
							<span class="material-icons text-lg">{{
								icons[entry.kind]
							}}</span>
						</span>
						<div class="min-w-0">
							<p
								class="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-row font-medium text-fg"
							>
								<span class="tabular-nums">
									@switch (entry.kind) {
										@case ("email") {
											Enviado por correo
										}
										@case ("payment") {
											Pago de
											{{ entry.payment.amount | money }}
										}
										@case ("version") {
											Versión
											{{ entry.versionNumber }} guardada
										}
									}
								</span>
								@if (
									entry.kind === "email" &&
									entry.isVersionPaid
								) {
									<span
										class="inline-flex items-center gap-1 text-xs font-medium text-success"
									>
										<span
											aria-hidden="true"
											class="material-icons !text-sm"
											>check_circle</span
										>Pagada
									</span>
								}
							</p>
							<p
								class="m-0 mt-0.5 text-[13px] wrap-anywhere text-fg-muted"
							>
								<time [attr.datetime]="entry.moment">{{
									day(entry.moment)
								}}</time>
								@if (
									entry.kind !== "version" &&
									entry.versionNumber !== null
								) {
									<span aria-hidden="true">{{ " · " }}</span>
									<span
										>versión {{ entry.versionNumber }}</span
									>
								}
								@if (entry.kind === "email") {
									<span aria-hidden="true">{{ " · " }}</span>
									<span>{{ recipients(entry.email) }}</span>
								}
							</p>
						</div>
						@if (entry.versionNumber; as number) {
							<div
								class="col-start-2 -ml-[14px] flex flex-wrap sm:col-start-3 sm:ml-0 sm:justify-end"
							>
								@if (
									entry.kind === "payment" &&
									entry.payment.isLatest
								) {
									<button
										uiButton
										variant="danger-ghost"
										size="sm"
										type="button"
										(click)="undone.emit(entry.payment)"
									>
										Deshacer pago
									</button>
								}
								<button
									uiButton
									variant="ghost"
									size="sm"
									type="button"
									(click)="opened.emit(number)"
								>
									Ver versión {{ number }}
								</button>
							</div>
						}
					</li>
				}
			</ol>
		</section>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class HistoryTimeline {
	readonly history = input.required<SummaryHistory>();
	readonly opened = output<number>();
	readonly undone = output<SummaryHistoryPayment>();

	private readonly heading =
		viewChild.required<ElementRef<HTMLElement>>("heading");

	protected readonly icons = ENTRY_ICONS;
	protected readonly day = formatEventDay;
	protected readonly entries = computed(() => historyEntries(this.history()));

	focusHeading() {
		this.heading().nativeElement.focus({ preventScroll: true });
	}

	protected recipients({ to, cc }: SummaryHistoryEmail): string {
		return cc.length > 0
			? `a ${to}, con copia a ${cc.join(", ")}`
			: `a ${to}`;
	}
}
