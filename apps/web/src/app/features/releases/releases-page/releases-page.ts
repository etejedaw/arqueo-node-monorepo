import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { APP_LOCALE } from "../../../core/locale/app-locale";
import { UiButton, UiEmptyState, UiSkeleton } from "../../../shared/ui";
import { ReleasesService } from "../releases";

const RELEASE_DATE = new Intl.DateTimeFormat(APP_LOCALE, {
	timeZone: "UTC",
	day: "numeric",
	month: "long",
	year: "numeric"
});

@Component({
	selector: "app-releases-page",
	imports: [UiButton, UiEmptyState, UiSkeleton],
	templateUrl: "./releases-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleasesPage {
	private readonly releases = inject(ReleasesService);

	protected readonly versions = rxResource({
		stream: () => this.releases.list()
	});

	protected dateOf(date: string): string {
		return RELEASE_DATE.format(new Date(date));
	}

	protected retry() {
		this.versions.reload();
	}
}
