import {
	ChangeDetectionStrategy,
	Component,
	inject,
	type OnDestroy,
	type OnInit,
	type TemplateRef,
	viewChild
} from "@angular/core";
import { NgpToast } from "ng-primitives/toast";

import { ToastService } from "../../../core/services/toast";
import {
	type Toast,
	type ToastVariant
} from "../../../core/services/toast.model";
import { UiIconButton } from "../icon-button/ui-icon-button";

const VARIANT_ICONS: Record<ToastVariant, string> = {
	info: "info",
	success: "check_circle",
	warning: "warning",
	error: "error"
};

const VARIANT_CLASSES: Record<ToastVariant, string> = {
	info: "text-brand",
	success: "text-success",
	warning: "text-warning",
	error: "text-danger"
};

@Component({
	selector: "ui-toast-container",
	imports: [NgpToast, UiIconButton],
	templateUrl: "./ui-toast-container.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiToastContainer implements OnInit, OnDestroy {
	private readonly toastService = inject(ToastService);
	private readonly toastTemplate =
		viewChild.required<TemplateRef<{ context: Toast }>>("toastTemplate");

	ngOnInit() {
		this.toastService.registerTemplate(this.toastTemplate());
	}

	ngOnDestroy() {
		this.toastService.unregisterTemplate(this.toastTemplate());
	}

	protected iconFor(variant: ToastVariant): string {
		return VARIANT_ICONS[variant];
	}

	protected classesFor(variant: ToastVariant): string {
		return VARIANT_CLASSES[variant];
	}
}
