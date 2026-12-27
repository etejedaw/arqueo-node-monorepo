import { ChangeDetectionStrategy, Component, input } from "@angular/core";

export type UiSkeletonVariant = "rect" | "circle" | "text";

@Component({
	selector: "ui-skeleton",
	template: `<span
		class="block bg-tint motion-safe:animate-[skeletonPulse_1.4s_ease-in-out_infinite]"
		[class.rounded-xl]="variant() === 'rect'"
		[class.rounded-full]="variant() !== 'rect'"
		[class.h-3]="variant() === 'text'"
		[class.h-full]="variant() !== 'text'"
	></span>`,
	host: { class: "block overflow-hidden" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiSkeleton {
	readonly variant = input<UiSkeletonVariant>("rect");
}
