import { DOCUMENT, Location } from "@angular/common";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";

import { UiButton } from "../../shared/ui";

const HOME_URL = "/";

@Component({
	selector: "app-error-page",
	imports: [RouterLink, UiButton],
	template: `
		<section
			class="mx-auto flex max-w-[640px] flex-col items-center rounded-[24px] border border-line-hover bg-surface px-6 py-12 text-center shadow-card sm:px-12 sm:py-16"
			[attr.aria-labelledby]="headingId()"
		>
			<span
				class="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-tint px-2.5 text-xs font-medium text-fg-secondary"
			>
				<span aria-hidden="true" class="material-icons !text-sm">{{
					icon()
				}}</span>
				Error {{ code() }}
			</span>
			<p
				aria-hidden="true"
				class="m-0 mt-4 font-display text-[112px] leading-[0.9] font-semibold tracking-[-0.05em] text-fg-muted tabular-nums select-none sm:text-[160px]"
			>
				{{ code() }}
			</p>
			<h1
				class="m-0 mt-6 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-fg sm:text-[32px]"
				[id]="headingId()"
			>
				{{ heading() }}
			</h1>
			<p class="m-0 mt-3 max-w-md text-[15px] text-fg-secondary">
				{{ message() }}
			</p>
			<div
				class="mt-8 flex flex-wrap items-center justify-center gap-[8px]"
			>
				<a uiButton variant="primary" [routerLink]="homeUrl">
					<span aria-hidden="true" class="material-icons text-base"
						>home</span
					>
					Ir al inicio
				</a>
				<button
					uiButton
					variant="secondary"
					type="button"
					(click)="goBack()"
				>
					<span aria-hidden="true" class="material-icons text-base"
						>arrow_back</span
					>
					Volver
				</button>
			</div>
		</section>
	`,
	host: { class: "block py-6 sm:py-12" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ErrorPage {
	private readonly location = inject(Location);
	private readonly router = inject(Router);
	private readonly document = inject(DOCUMENT);

	readonly code = input.required<string>();
	readonly icon = input.required<string>();
	readonly heading = input.required<string>();
	readonly message = input.required<string>();

	protected readonly homeUrl = HOME_URL;

	protected readonly headingId = computed(
		() => `error-heading-${this.code()}`
	);

	protected goBack() {
		const history = this.document.defaultView?.history;
		if (history && history.length > 1) {
			this.location.back();
		} else {
			this.router.navigateByUrl(HOME_URL);
		}
	}
}
