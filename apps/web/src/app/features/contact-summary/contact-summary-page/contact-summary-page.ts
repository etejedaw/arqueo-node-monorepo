import {
	afterRenderEffect,
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	inject,
	signal,
	viewChild
} from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { NgpTooltipTrigger } from "ng-primitives/tooltip";

import {
	type ContactSummary,
	type ContactSummaryAdjustment,
	type MonthRef,
	type SummaryHistoryPayment
} from "../../../core/models";
import { DialogService } from "../../../core/services/dialog";
import { ToastService } from "../../../core/services/toast";
import { UiButton, UiEyebrow, UiTooltip } from "../../../shared/ui";
import { MoneyPipe, SignedMoneyPipe } from "../../../shared/utils/money-pipe";
import {
	monthContactsPath,
	monthLabel,
	monthName
} from "../../../shared/utils/month-calendar";
import { AdjustmentEditor } from "../components/adjustment-editor/adjustment-editor";
import {
	type AdjustmentEditorData,
	type AdjustmentEditorResult
} from "../components/adjustment-editor/adjustment-editor.model";
import { AdjustmentLine } from "../components/adjustment-line/adjustment-line";
import { HistoryTimeline } from "../components/history-timeline/history-timeline";
import { LastEmail } from "../components/last-email/last-email";
import { LoadFailure } from "../components/load-failure/load-failure";
import { PaySummaryDialog } from "../components/pay-summary-dialog/pay-summary-dialog";
import {
	type PaySummaryData,
	type PaySummaryResult
} from "../components/pay-summary-dialog/pay-summary-dialog.model";
import { PaymentState } from "../components/payment-state/payment-state";
import { SendSummaryDialog } from "../components/send-summary-dialog/send-summary-dialog";
import {
	type SendSummaryData,
	type SendSummaryResult
} from "../components/send-summary-dialog/send-summary-dialog.model";
import { SummaryGroup } from "../components/summary-group/summary-group";
import { SummaryLine } from "../components/summary-line/summary-line";
import { SummarySkeleton } from "../components/summary-skeleton/summary-skeleton";
import { UndoPaymentDialog } from "../components/undo-payment-dialog/undo-payment-dialog";
import {
	type UndoPaymentData,
	type UndoPaymentResult
} from "../components/undo-payment-dialog/undo-payment-dialog.model";
import { VersionDialog } from "../components/version-dialog/version-dialog";
import { type VersionData } from "../components/version-dialog/version-dialog.model";
import { ContactSummaryService } from "../contact-summary";
import { drawSummaryPicture } from "../draw-summary-picture";
import { injectRouteMonth } from "../inject-route-month";
import { loadProblem } from "../load-problem";
import { paymentChoices } from "../payment-choices";
import { sharePicture } from "../share-picture";
import { summaryPicture } from "../summary-picture";

const DOWNLOADED_MESSAGE =
	"Descargamos la imagen del resumen. Adjúntala donde quieras enviarla.";
const SHARE_FAILED_MESSAGE =
	"No se pudo compartir el resumen. Inténtalo de nuevo.";
const NOT_SAVED_MESSAGE =
	"La imagen está lista, pero no quedó guardada en el historial.";

@Component({
	selector: "app-contact-summary-page",
	imports: [
		AdjustmentLine,
		HistoryTimeline,
		LastEmail,
		LoadFailure,
		MoneyPipe,
		NgpTooltipTrigger,
		PaymentState,
		RouterLink,
		SignedMoneyPipe,
		SummaryGroup,
		SummaryLine,
		SummarySkeleton,
		UiButton,
		UiEyebrow,
		UiTooltip
	],
	templateUrl: "./contact-summary-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ContactSummaryPage {
	private readonly dialogs = inject(DialogService);
	private readonly summaryService = inject(ContactSummaryService);
	private readonly toast = inject(ToastService);
	private readonly params = toSignal(inject(ActivatedRoute).paramMap, {
		requireSync: true
	});

	protected readonly month = injectRouteMonth();
	protected readonly contactId = computed(
		() => this.params().get("contactId") ?? ""
	);
	protected readonly label = computed(() => monthLabel(this.month()));
	protected readonly contactsPath = computed(() =>
		monthContactsPath(this.month())
	);
	protected readonly summary = rxResource({
		params: () => ({ month: this.month(), contactId: this.contactId() }),
		stream: ({ params }) =>
			this.summaryService.get(params.month, params.contactId)
	});
	protected readonly problem = computed(() =>
		loadProblem(this.summary.error())
	);
	protected readonly history = rxResource({
		params: () => ({ month: this.month(), contactId: this.contactId() }),
		stream: ({ params }) =>
			this.summaryService.history(params.month, params.contactId)
	});
	protected readonly hasHistory = computed(() => {
		const { versions, emails, payments } = this.loadedHistory() ?? {
			versions: [],
			emails: [],
			payments: []
		};
		return versions.length + emails.length + payments.length > 0;
	});
	protected readonly onlyPaidVersion = computed(() => {
		const payments = this.loadedHistory()?.payments ?? [];
		return payments.length === 1 ? payments[0].versionNumber : null;
	});
	protected readonly choices = computed(() =>
		this.summary.hasValue()
			? paymentChoices(this.summary.value(), this.loadedHistory())
			: []
	);
	protected readonly isRefreshing = computed(
		() => this.summary.isLoading() || this.history.isLoading()
	);
	protected readonly isSharing = signal(false);

	private readonly contactName =
		viewChild<ElementRef<HTMLElement>>("contactName");
	private readonly timeline = viewChild(HistoryTimeline);
	private readonly lostFocusTarget = signal<"summary" | "history" | null>(
		null
	);

	constructor() {
		afterRenderEffect({ write: () => this.recoverLostFocus() });
	}

	protected openPayment() {
		if (
			this.isRefreshing() ||
			!this.summary.hasValue() ||
			this.choices().length === 0
		) {
			return;
		}
		const { contact, payment } = this.summary.value();
		this.dialogs
			.open<PaySummaryData, PaySummaryResult>(PaySummaryDialog, {
				data: {
					month: this.month(),
					contact,
					payment,
					choices: this.choices()
				}
			})
			.afterClosed.subscribe(result => {
				if (result?.isOutdated) {
					this.reloadAll();
					this.lostFocusTarget.set("summary");
				}
			});
	}

	protected openUndo(payment: SummaryHistoryPayment) {
		this.dialogs
			.open<UndoPaymentData, UndoPaymentResult>(UndoPaymentDialog, {
				data: {
					month: this.month(),
					contactId: this.contactId(),
					payment
				}
			})
			.afterClosed.subscribe(result => {
				if (result?.isOutdated) {
					this.reloadAll();
					this.lostFocusTarget.set("history");
				}
			});
	}

	protected openVersion(number: number) {
		this.dialogs.open<VersionData>(VersionDialog, {
			data: {
				month: this.month(),
				contactId: this.contactId(),
				number
			}
		});
	}

	protected openAdjustment(adjustment: ContactSummaryAdjustment | null) {
		if (!this.summary.hasValue()) {
			return;
		}
		this.dialogs
			.open<AdjustmentEditorData, AdjustmentEditorResult>(
				AdjustmentEditor,
				{
					data: {
						month: this.month(),
						contact: this.summary.value().contact,
						adjustment
					}
				}
			)
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.summary.reload();
				}
			});
	}

	protected openSending() {
		if (!this.summary.hasValue()) {
			return;
		}
		this.dialogs
			.open<SendSummaryData, SendSummaryResult>(SendSummaryDialog, {
				data: {
					month: this.month(),
					contact: this.summary.value().contact
				}
			})
			.afterClosed.subscribe(result => {
				if (result?.isOutdated) {
					this.reloadAll();
				}
			});
	}

	protected async share() {
		if (this.isSharing() || !this.summary.hasValue()) {
			return;
		}
		this.isSharing.set(true);
		try {
			const month = this.month();
			const summary = this.summary.value();
			const picture = await drawSummaryPicture(
				summaryPicture(summary, month)
			);
			const outcome = await sharePicture(
				picture,
				`resumen-${monthName(month)}-${month.year}.png`
			);
			if (outcome === "downloaded") {
				this.toast.success(DOWNLOADED_MESSAGE);
			}
			if (outcome !== "cancelled") {
				this.saveSharedVersion(month, summary);
			}
		} catch {
			this.toast.error(SHARE_FAILED_MESSAGE);
		} finally {
			this.isSharing.set(false);
		}
	}

	protected retry() {
		this.reloadAll();
	}

	private loadedHistory() {
		return this.history.hasValue() ? this.history.value() : null;
	}

	private saveSharedVersion(
		month: MonthRef,
		{ contact, revision }: ContactSummary
	) {
		this.summaryService.saveVersion(month, contact.id, revision).subscribe({
			next: () => this.history.reload(),
			error: () => {
				this.toast.warning(NOT_SAVED_MESSAGE);
				this.reloadAll();
			}
		});
	}

	private reloadAll() {
		this.summary.reload();
		this.history.reload();
	}

	private recoverLostFocus() {
		const target = this.lostFocusTarget();
		if (!target || this.isRefreshing()) {
			return;
		}
		this.lostFocusTarget.set(null);
		if (document.activeElement !== document.body) {
			return;
		}
		const timeline = this.timeline();
		if (target === "history" && timeline) {
			timeline.focusHeading();
			return;
		}
		this.contactName()?.nativeElement.focus({ preventScroll: true });
	}
}
