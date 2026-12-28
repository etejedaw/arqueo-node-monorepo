import { ChangeDetectionStrategy, Component } from "@angular/core";

import { UiSkeleton } from "../../../../shared/ui";

@Component({
	selector: "app-month-skeleton",
	imports: [UiSkeleton],
	template: `
		<div aria-hidden="true">
			<ui-skeleton
				class="mb-4 h-[46px] rounded-full lg:ml-auto lg:h-[32px] lg:w-[270px]"
			/>
			<div
				class="grid overflow-hidden rounded-page border border-line-hover bg-surface shadow-card lg:grid-cols-2"
			>
				@for (page of pages; track page) {
					<div
						class="flex-col gap-8 px-5 pt-6 pb-5 lg:gap-[34px] lg:px-12 lg:pt-11 lg:pb-10"
						[class]="
							page === 0
								? 'hidden lg:flex lg:border-r lg:border-line'
								: 'flex'
						"
					>
						<div class="flex items-center gap-2.5">
							<ui-skeleton class="h-7 w-32" />
							<ui-skeleton class="h-6 w-14 rounded-full" />
						</div>
						@for (section of sections; track section) {
							<div>
								<div
									class="flex items-center justify-between gap-3 pb-2.5"
								>
									<ui-skeleton variant="text" class="w-28" />
									<ui-skeleton variant="text" class="w-20" />
								</div>
								@for (row of rows; track row) {
									<div
										class="flex min-h-[52px] items-center gap-3.5 border-t border-line"
									>
										@if (page === 1) {
											<ui-skeleton
												variant="circle"
												class="size-[22px]"
											/>
										}
										<ui-skeleton
											variant="text"
											class="flex-1"
										/>
										<ui-skeleton
											variant="text"
											class="w-20"
										/>
									</div>
								}
							</div>
						}
						<ui-skeleton class="h-[66px] rounded-card" />
					</div>
				}
			</div>
		</div>
		<p class="sr-only" role="status">Cargando el mes</p>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class MonthSkeleton {
	protected readonly pages = [0, 1];
	protected readonly sections = [0, 1];
	protected readonly rows = [0, 1, 2];
}
