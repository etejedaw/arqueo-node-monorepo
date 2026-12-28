import { ChangeDetectionStrategy, Component } from "@angular/core";

import { AUTHOR_URL, PROJECT_SITE_URL } from "../project-links";

const LINK_CLASS =
	"inline-flex min-h-[44px] items-center text-fg-secondary no-underline transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

@Component({
	selector: "app-site-footer",
	template: `
		<footer
			class="mx-auto max-w-[var(--page-max-width)] px-[var(--page-pad-x)] text-compact text-fg-muted"
		>
			<div
				class="flex flex-wrap items-center justify-between gap-x-5 border-t border-line-hover py-2 max-sm:flex-col max-sm:items-start"
			>
				<a
					target="_blank"
					rel="noopener noreferrer"
					[class]="linkClass"
					[href]="projectSiteUrl"
					>arqueo.web<span class="sr-only">
						(se abre en otra pestaña)</span
					></a
				>
				<p class="m-0">
					Hecho con <span class="text-brand">♥</span> por
					<a
						target="_blank"
						rel="noopener noreferrer"
						[class]="linkClass"
						[href]="authorUrl"
						>Esteban Tejeda<span class="sr-only">
							(se abre en otra pestaña)</span
						></a
					>
				</p>
			</div>
		</footer>
	`,
	host: { class: "block shrink-0" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SiteFooter {
	protected readonly linkClass = LINK_CLASS;
	protected readonly projectSiteUrl = PROJECT_SITE_URL;
	protected readonly authorUrl = AUTHOR_URL;
}
