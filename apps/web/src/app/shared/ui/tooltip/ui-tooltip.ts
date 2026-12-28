import { ChangeDetectionStrategy, Component } from "@angular/core";
import { NgpTooltip } from "ng-primitives/tooltip";

@Component({
	selector: "ui-tooltip",
	template: "<ng-content />",
	hostDirectives: [NgpTooltip],
	host: {
		class: "fixed z-[1010] max-w-[16rem] px-3 py-2 bg-primary text-on-primary text-xs leading-snug rounded-[10px] shadow-popover motion-safe:data-[enter]:animate-[uiFadeUp_140ms_ease-out]"
	},
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiTooltip {}
