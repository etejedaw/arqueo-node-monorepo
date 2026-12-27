import { computed, Directive, input } from "@angular/core";

export type UiFilterChipSize = "sm" | "md";
export type UiFilterChipTouchTarget = "grow" | "area";

const BASE_CLASS =
	"inline-flex items-center justify-center gap-1.5 rounded-full border font-medium font-sans cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const SIZE_CLASSES: Record<UiFilterChipSize, string> = {
	sm: "min-h-[32px] px-3 text-sm",
	md: "min-h-[36px] px-4 text-base backdrop-blur"
};

const IDLE_CLASSES: Record<UiFilterChipSize, string> = {
	sm: "border-line-hover bg-surface text-fg-secondary hover:bg-tint hover:text-fg",
	md: "border-line-hover bg-surface/80 text-fg-secondary hover:bg-tint hover:text-fg"
};

const SELECTED_CLASS = "border-brand bg-brand-subtle text-brand";

const TOUCH_TARGET_CLASSES: Record<UiFilterChipTouchTarget, string> = {
	grow: "tap:min-h-[44px] tap:min-w-[44px]",
	area: "tap-area shrink-0"
};

@Directive({
	selector: "button[uiFilterChip]",
	host: {
		type: "button",
		"[class]": "classes()",
		"[attr.data-selected]": "selected() ? '' : null"
	}
})
export class UiFilterChip {
	readonly chipSize = input<UiFilterChipSize>("sm");
	readonly selected = input(false);
	readonly touchTarget = input<UiFilterChipTouchTarget>("grow");

	protected readonly classes = computed(() =>
		[
			BASE_CLASS,
			SIZE_CLASSES[this.chipSize()],
			this.selected() ? SELECTED_CLASS : IDLE_CLASSES[this.chipSize()],
			TOUCH_TARGET_CLASSES[this.touchTarget()]
		].join(" ")
	);
}
