import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DOCUMENT,
	inject,
	InjectionToken,
	signal
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SwUpdate, type VersionReadyEvent } from "@angular/service-worker";
import { filter } from "rxjs";

import { UiButton } from "../../shared/ui/button/ui-button";
import { UiIconButton } from "../../shared/ui/icon-button/ui-icon-button";

const NOTICE_MESSAGES = {
	"version-ready": "Hay una versión nueva de Arqueo.",
	unrecoverable: "Arqueo necesita recargarse para seguir funcionando."
} as const;

type UpdateNoticeKind = keyof typeof NOTICE_MESSAGES;

const CARD_CLASS =
	"pointer-events-auto w-full max-w-[400px] gap-3 rounded-card border border-line-hover bg-surface py-2 pr-2 pl-4 shadow-toast motion-safe:animate-[uiFadeUp_200ms_ease-out]";

export const PAGE_RELOADER = new InjectionToken<() => void>("PAGE_RELOADER", {
	providedIn: "root",
	factory: () => {
		const document = inject(DOCUMENT);
		return () => document.location.reload();
	}
});

@Component({
	selector: "app-update-notice",
	imports: [UiButton, UiIconButton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: {
		class: "pointer-events-none fixed inset-x-4 bottom-[calc(var(--bottom-nav-offset)+env(safe-area-inset-bottom)+16px)] z-50 flex justify-center sm:bottom-4 sm:left-auto sm:w-[400px]"
	},
	template: `
		<div class="flex items-center" [class]="cardClass()">
			@if (kind()) {
				<span
					aria-hidden="true"
					class="material-icons text-lg text-brand"
					>system_update_alt</span
				>
			}
			<p role="status" class="flex-1 text-base leading-snug text-fg">
				{{ message() }}
			</p>
			@if (kind(); as currentKind) {
				<button
					uiButton
					size="sm"
					type="button"
					class="shrink-0"
					[attr.aria-busy]="isReloading() ? true : null"
					(click)="reload()"
				>
					Recargar
				</button>
				@if (currentKind === "version-ready") {
					<button
						uiIconButton
						shape="circle"
						type="button"
						class="shrink-0"
						aria-label="Cerrar aviso"
						(click)="dismiss()"
					>
						<span
							aria-hidden="true"
							class="material-icons text-base"
							>close</span
						>
					</button>
				}
			}
		</div>
	`
})
export class UpdateNotice {
	private readonly swUpdate = inject(SwUpdate);
	private readonly reloadPage = inject(PAGE_RELOADER);

	protected readonly kind = signal<UpdateNoticeKind | null>(null);
	protected readonly isReloading = signal(false);
	protected readonly message = computed(() => {
		const kind = this.kind();
		return kind ? NOTICE_MESSAGES[kind] : "";
	});
	protected readonly cardClass = computed(() =>
		this.kind() ? CARD_CLASS : ""
	);

	constructor() {
		if (!this.swUpdate.isEnabled) {
			return;
		}
		this.swUpdate.versionUpdates
			.pipe(
				filter(
					(event): event is VersionReadyEvent =>
						event.type === "VERSION_READY"
				),
				takeUntilDestroyed()
			)
			.subscribe(() => {
				if (this.kind() !== "unrecoverable") {
					this.kind.set("version-ready");
				}
			});
		this.swUpdate.unrecoverable
			.pipe(takeUntilDestroyed())
			.subscribe(() => this.kind.set("unrecoverable"));
	}

	protected async reload() {
		if (this.isReloading()) {
			return;
		}
		this.isReloading.set(true);
		if (this.kind() === "version-ready") {
			await this.swUpdate.activateUpdate().catch(() => false);
		}
		this.reloadPage();
	}

	protected dismiss() {
		this.kind.set(null);
	}
}
