import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { APP_LOCALE } from "../../../../core/locale/app-locale";
import { type SessionScope, type UserSession } from "../../../../core/models";
import { DialogService } from "../../../../core/services/dialog";
import { ToastService } from "../../../../core/services/toast";
import { reportHttpFailure } from "../../../../core/utils/http-failure";
import { UiAlert, UiButton, UiSkeleton } from "../../../../shared/ui";
import { timeAgo } from "../../../../shared/utils/time-ago";
import { describeDevice } from "../../session-device";
import { SessionsService } from "../../sessions";
import { CloseSessionsDialog } from "../close-sessions-dialog/close-sessions-dialog";
import {
	type CloseSessionsData,
	type CloseSessionsResult
} from "../close-sessions-dialog/close-sessions-dialog.model";

const OPENED_DATE = new Intl.DateTimeFormat(APP_LOCALE, {
	timeZone: "America/Santiago",
	day: "numeric",
	month: "long",
	year: "numeric"
});
const CLOSE_FAILED_MESSAGE =
	"No se pudo cerrar esa sesión. Inténtalo de nuevo.";

@Component({
	selector: "app-sessions-list",
	imports: [UiAlert, UiButton, UiSkeleton],
	templateUrl: "./sessions-list.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionsList {
	private readonly sessionsService = inject(SessionsService);
	private readonly dialogs = inject(DialogService);
	private readonly toast = inject(ToastService);

	protected readonly describeDevice = describeDevice;
	protected readonly timeAgo = timeAgo;
	protected readonly closingIds = signal<ReadonlySet<string>>(new Set());
	protected readonly sessions = rxResource({
		stream: () => this.sessionsService.list()
	});
	protected readonly hasOthers = computed(
		() =>
			this.sessions.hasValue() &&
			this.sessions.value().some(({ isCurrent }) => !isCurrent)
	);

	reload() {
		this.sessions.reload();
	}

	protected openedOn(moment: string): string {
		return OPENED_DATE.format(new Date(moment));
	}

	protected closeSession({ id, userAgent }: UserSession) {
		if (this.closingIds().has(id)) {
			return;
		}
		this.closingIds.update(ids => new Set(ids).add(id));
		this.sessionsService.close(id).subscribe({
			next: () => {
				this.finishClosing(id);
				this.toast.success(
					`Cerramos la sesión de ${describeDevice(userAgent).name}.`
				);
			},
			error: (error: unknown) => {
				this.finishClosing(id);
				reportHttpFailure(this.toast, error, CLOSE_FAILED_MESSAGE);
			}
		});
	}

	protected confirmClosing(scope: SessionScope) {
		this.dialogs
			.open<CloseSessionsData, CloseSessionsResult>(CloseSessionsDialog, {
				data: { scope }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed && scope === "others") {
					this.reload();
				}
			});
	}

	private finishClosing(id: string) {
		this.closingIds.update(
			ids => new Set([...ids].filter(closing => closing !== id))
		);
		this.reload();
	}
}
