import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { UpdatesService } from "../../core/services/updates";
import { UiButton, UiIconButton } from "../../shared/ui";

const PUBLIC_CHANGELOG_URL = "https://arqueo.web.etejeda.dev/changelog/";

function shortVersion(version: string): string {
	return version.split(".").slice(0, 2).join(".");
}

@Component({
	selector: "app-release-notice",
	imports: [UiButton, UiIconButton],
	template: `
		@if (notice(); as notice) {
			<section
				aria-label="Versión nueva disponible"
				class="flex items-center gap-3 rounded-card border border-line-hover bg-surface py-2 pr-2 pl-4 max-sm:flex-wrap"
			>
				<span
					aria-hidden="true"
					class="material-icons text-lg text-brand max-sm:hidden"
					>new_releases</span
				>
				<p class="m-0 flex-1 text-base leading-snug text-fg">
					<strong class="font-semibold"
						>Arqueo {{ notice.available }} ya está
						disponible.</strong
					>
					Tu servidor tiene la {{ notice.installed }}.
				</p>
				<button
					uiIconButton
					shape="circle"
					type="button"
					class="shrink-0 sm:order-last"
					aria-label="Ocultar el aviso de esta versión"
					(click)="dismiss()"
				>
					<span aria-hidden="true" class="material-icons text-base"
						>close</span
					>
				</button>
				<a
					uiButton
					variant="secondary"
					size="sm"
					class="shrink-0 max-sm:w-full"
					target="_blank"
					rel="noopener noreferrer"
					[href]="changelogUrl"
					>Ver qué trae<span class="sr-only">
						(se abre en otra pestaña)</span
					></a
				>
			</section>
		}
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleaseNotice {
	private readonly updates = inject(UpdatesService);
	private readonly update = rxResource({
		stream: () => this.updates.find()
	});
	private readonly availableVersion = computed(() =>
		this.update.hasValue() ? this.update.value().availableVersion : null
	);

	protected readonly changelogUrl = PUBLIC_CHANGELOG_URL;
	protected readonly notice = computed(() => {
		const available = this.availableVersion();
		const installed = this.update.hasValue()
			? this.update.value().installedVersion
			: null;
		if (
			!available ||
			!installed ||
			available === this.updates.dismissedVersion()
		) {
			return null;
		}
		return {
			available: shortVersion(available),
			installed: shortVersion(installed)
		};
	});

	protected dismiss() {
		const available = this.availableVersion();
		if (available) {
			this.updates.dismiss(available);
		}
	}
}
