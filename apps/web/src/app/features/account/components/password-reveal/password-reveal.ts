import { DOCUMENT } from "@angular/common";
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	inject,
	input,
	signal,
	viewChild
} from "@angular/core";

import { UiButton } from "../../../../shared/ui";

type CopyOutcome = "copied" | "failed";

const COPY_OUTCOME_TEXT: Record<CopyOutcome, string> = {
	copied: "Copiada. Ya puedes enviársela.",
	failed: "No se pudo copiar. La dejamos seleccionada para que la copies a mano."
};

@Component({
	selector: "app-password-reveal",
	imports: [UiButton],
	template: `
		<div class="rounded-card bg-tint px-4 py-4">
			<p class="m-0 text-sm font-medium text-fg-secondary">
				Contraseña de {{ userName() }}
			</p>
			<div
				class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
			>
				<code
					#passwordText
					class="min-w-0 font-mono text-xl font-semibold tracking-wide text-fg select-all wrap-anywhere"
					>{{ password() }}</code
				>
				<button
					#copyButton
					uiButton
					variant="secondary"
					type="button"
					class="shrink-0 max-sm:!min-h-[44px] max-sm:w-full tap:!min-h-[44px]"
					(click)="copy()"
				>
					<span aria-hidden="true" class="material-icons text-lg">{{
						outcome() === "copied" ? "check" : "content_copy"
					}}</span>
					Copiar contraseña
				</button>
			</div>
			<p
				role="status"
				class="m-0 mt-2 text-sm text-fg-secondary empty:hidden"
			>
				{{ outcomeText() }}
			</p>
		</div>
		<p class="m-0 mt-3 text-base text-fg-secondary">
			Solo se muestra esta vez y no se envía por correo: cópiala y házsela
			llegar a {{ userName() }}. Si se pierde, se puede generar otra.
		</p>
	`,
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasswordReveal {
	private readonly document = inject(DOCUMENT);
	private readonly passwordText =
		viewChild.required<ElementRef<HTMLElement>>("passwordText");

	private readonly copyButton = viewChild.required("copyButton", {
		read: ElementRef<HTMLButtonElement>
	});

	readonly password = input.required<string>();
	readonly userName = input.required<string>();

	protected readonly outcome = signal<CopyOutcome | null>(null);

	constructor() {
		afterNextRender({
			write: () => this.copyButton().nativeElement.focus()
		});
	}

	protected outcomeText(): string {
		const outcome = this.outcome();
		return outcome ? COPY_OUTCOME_TEXT[outcome] : "";
	}

	protected async copy() {
		try {
			await navigator.clipboard.writeText(this.password());
			this.outcome.set("copied");
		} catch {
			this.document
				.getSelection()
				?.selectAllChildren(this.passwordText().nativeElement);
			this.outcome.set("failed");
		}
	}
}
