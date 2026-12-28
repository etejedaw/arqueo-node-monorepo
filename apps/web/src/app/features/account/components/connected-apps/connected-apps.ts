import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { APP_LOCALE } from "../../../../core/locale/app-locale";
import { type ConnectedApp } from "../../../../core/models";
import { DialogService } from "../../../../core/services/dialog";
import { UiAlert, UiButton, UiSkeleton } from "../../../../shared/ui";
import { ConnectionsService } from "../../connections";
import { DisconnectAppDialog } from "../disconnect-app-dialog/disconnect-app-dialog";
import {
	type DisconnectAppData,
	type DisconnectAppResult
} from "../disconnect-app-dialog/disconnect-app-dialog.model";

const CONNECTION_DATE = new Intl.DateTimeFormat(APP_LOCALE, {
	timeZone: "America/Santiago",
	day: "numeric",
	month: "long",
	year: "numeric"
});

@Component({
	selector: "app-connected-apps",
	imports: [UiAlert, UiButton, UiSkeleton],
	templateUrl: "./connected-apps.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConnectedApps {
	private readonly connections = inject(ConnectionsService);
	private readonly dialogs = inject(DialogService);

	protected readonly apps = rxResource({
		stream: () => this.connections.list()
	});

	protected canModify({ scopes }: ConnectedApp): boolean {
		return scopes.includes("finances:write");
	}

	protected dateOf(moment: string): string {
		return CONNECTION_DATE.format(new Date(moment));
	}

	protected retry() {
		this.apps.reload();
	}

	protected confirmDisconnect(app: ConnectedApp) {
		this.dialogs
			.open<DisconnectAppData, DisconnectAppResult>(DisconnectAppDialog, {
				data: { app }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.apps.reload();
				}
			});
	}
}
