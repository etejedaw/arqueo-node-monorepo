import { ChangeDetectionStrategy, Component } from "@angular/core";

import { UiSkeleton } from "../../../../shared/ui";

@Component({
	selector: "app-summary-skeleton",
	imports: [UiSkeleton],
	template: `
		<div aria-hidden="true">
			<div
				class="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-3 pb-9 max-sm:pb-6"
			>
				<div class="min-w-0">
					<ui-skeleton variant="text" class="w-28" />
					<ui-skeleton
						class="mt-3 h-[44px] w-56 max-w-full md:h-[68px] md:w-80"
					/>
				</div>
				<div class="flex flex-col gap-3 md:items-end">
					<ui-skeleton variant="text" class="w-24" />
					<ui-skeleton
						class="h-[48px] w-64 max-w-full md:h-[60px] md:w-72"
					/>
					<ui-skeleton variant="text" class="w-80 max-w-full" />
					<ui-skeleton
						class="mt-1 h-[40px] w-32 rounded-full tap:h-[44px]"
					/>
				</div>
			</div>
			<div
				class="grid overflow-hidden rounded-page border border-line-hover bg-surface min-[900px]:grid-cols-2"
			>
				@for (page of pages; track page) {
					<div
						class="flex flex-col gap-3 border-line px-[18px] py-7 not-first:border-t sm:px-8 min-[900px]:px-12 min-[900px]:py-11 min-[900px]:not-first:border-t-0 min-[900px]:not-last:border-r"
					>
						<ui-skeleton class="h-6 w-44" />
						<ui-skeleton variant="text" class="w-56 max-w-full" />
						<div class="mt-1 border-b border-line">
							@for (row of rows; track row) {
								<div
									class="flex min-h-[52px] items-center gap-3.5 border-t border-line"
								>
									<ui-skeleton
										variant="text"
										class="flex-1"
									/>
									<ui-skeleton variant="text" class="w-20" />
								</div>
							}
						</div>
						<ui-skeleton class="h-[60px] w-full rounded-card" />
					</div>
				}
			</div>
		</div>
		<p class="sr-only" role="status">Cargando el resumen</p>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SummarySkeleton {
	protected readonly pages = [0, 1];
	protected readonly rows = [0, 1, 2];
}
