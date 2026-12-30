import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource, toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { NgpTooltipTrigger } from "ng-primitives/tooltip";

import { type ContactSummaryAdjustment } from "../../../core/models";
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
import { LastEmail } from "../components/last-email/last-email";
import { LoadFailure } from "../components/load-failure/load-failure";
import { SendSummaryDialog } from "../components/send-summary-dialog/send-summary-dialog";
import {
	type SendSummaryData,
	type SendSummaryResult
} from "../components/send-summary-dialog/send-summary-dialog.model";
import { SummaryGroup } from "../components/summary-group/summary-group";
import { SummaryLine } from "../components/summary-line/summary-line";
import { SummarySkeleton } from "../components/summary-skeleton/summary-skeleton";
import { ContactSummaryService } from "../contact-summary";
import { drawSummaryPicture } from "../draw-summary-picture";
import { injectRouteMonth } from "../inject-route-month";
import { loadProblem } from "../load-problem";
import { sharePicture } from "../share-picture";
import { summaryPicture } from "../summary-picture";

const DOWNLOADED_MESSAGE =
	"Descargamos la imagen del resumen. Adjúntala donde quieras enviarla.";
const SHARE_FAILED_MESSAGE =
	"No se pudo compartir el resumen. Inténtalo de nuevo.";

@Component({
	selector: "app-contact-summary-page",
	imports: [
		AdjustmentLine,
		LastEmail,
		LoadFailure,
		MoneyPipe,
		NgpTooltipTrigger,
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
	protected readonly isSharing = signal(false);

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
					this.summary.reload();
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
			const picture = await drawSummaryPicture(
				summaryPicture(this.summary.value(), month)
			);
			const outcome = await sharePicture(
				picture,
				`resumen-${monthName(month)}-${month.year}.png`
			);
			if (outcome === "downloaded") {
				this.toast.success(DOWNLOADED_MESSAGE);
			}
		} catch {
			this.toast.error(SHARE_FAILED_MESSAGE);
		} finally {
			this.isSharing.set(false);
		}
	}

	protected retry() {
		this.summary.reload();
	}
}
