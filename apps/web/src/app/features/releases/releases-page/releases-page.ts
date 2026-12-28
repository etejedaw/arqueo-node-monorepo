import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	inject,
	Injector,
	signal,
	viewChildren
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { APP_LOCALE } from "../../../core/locale/app-locale";
import { type VersionReleases } from "../../../core/models";
import { UiButton, UiEmptyState, UiSkeleton } from "../../../shared/ui";
import { ReleasesService } from "../releases";

const PAGE_SIZE = 5;
const RELEASE_DATE = new Intl.DateTimeFormat(APP_LOCALE, {
	timeZone: "UTC",
	day: "numeric",
	month: "long",
	year: "numeric"
});

function firstReleases(
	versions: readonly VersionReleases[],
	limit: number
): VersionReleases[] {
	let remaining = limit;
	return versions.flatMap(({ version, releases }) => {
		const shown = releases.slice(0, remaining);
		remaining -= shown.length;
		return shown.length > 0 ? [{ version, releases: shown }] : [];
	});
}

@Component({
	selector: "app-releases-page",
	imports: [UiButton, UiEmptyState, UiSkeleton],
	templateUrl: "./releases-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleasesPage {
	private readonly releases = inject(ReleasesService);
	private readonly injector = inject(Injector);
	private readonly titles =
		viewChildren<ElementRef<HTMLHeadingElement>>("title");
	private readonly limit = signal(PAGE_SIZE);

	protected readonly versions = rxResource({
		stream: () => this.releases.list()
	});
	private readonly allVersions = computed(() =>
		this.versions.hasValue() ? this.versions.value() : []
	);
	protected readonly visibleVersions = computed(() =>
		firstReleases(this.allVersions(), this.limit())
	);
	protected readonly hasMore = computed(
		() =>
			this.allVersions().flatMap(({ releases }) => releases).length >
			this.limit()
	);

	protected dateOf(date: string): string {
		return RELEASE_DATE.format(new Date(date));
	}

	protected showMore() {
		const firstNew = this.limit();
		this.limit.update(limit => limit + PAGE_SIZE);
		afterNextRender(() => this.titles()[firstNew]?.nativeElement.focus(), {
			injector: this.injector
		});
	}

	protected retry() {
		this.versions.reload();
	}
}
