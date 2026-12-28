import {
	ChangeDetectionStrategy,
	Component,
	computed,
	type ElementRef,
	input,
	model,
	output,
	signal,
	viewChild
} from "@angular/core";

import { isFullEmail } from "../../utils/email-rules";

const SEPARATORS = /[\s,;]+/;

@Component({
	selector: "ui-email-list",
	template: `
		<div
			class="ui-input flex flex-wrap items-center gap-2 !px-[10px] !py-[7px]"
			[class.!border-danger]="invalid() && touched()"
			[attr.data-focus]="isFocused() ? '' : null"
		>
			@if (tags().length > 0) {
				<ul class="contents list-none">
					@for (tag of tags(); track tag; let index = $index) {
						<li
							class="inline-flex h-[28px] max-w-full items-center gap-1 rounded-full border border-transparent bg-tint pr-[2px] pl-[10px] text-sm text-fg"
							[class.!border-danger]="!isFullEmail(tag)"
							[class.!text-danger]="!isFullEmail(tag)"
						>
							@if (!isFullEmail(tag)) {
								<span
									aria-hidden="true"
									class="material-icons shrink-0 !text-sm"
									>error_outline</span
								>
							}
							<span class="min-w-0 truncate">{{ tag }}</span>
							<button
								type="button"
								class="relative inline-flex size-[24px] shrink-0 items-center justify-center rounded-full transition hover:bg-line-hover focus-visible:outline-2 focus-visible:outline-brand tap:after:absolute tap:after:-inset-[10px]"
								[attr.aria-label]="'Quitar ' + tag"
								(click)="remove(index)"
							>
								<span
									aria-hidden="true"
									class="material-icons !text-sm"
									>close</span
								>
							</button>
						</li>
					}
				</ul>
			}
			<input
				#field
				class="h-[28px] min-w-[9rem] flex-1 border-0 bg-transparent p-0 px-1 text-fg outline-none placeholder:text-fg-muted"
				inputmode="email"
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
				[id]="inputId()"
				[placeholder]="tags().length > 0 ? '' : placeholder()"
				[value]="draft()"
				[attr.aria-invalid]="invalid() && touched() ? true : null"
				[attr.aria-describedby]="describedBy()"
				(input)="write(field.value)"
				(keydown.enter)="onEnter($event)"
				(keydown.backspace)="onBackspace($event)"
				(focus)="isFocused.set(true)"
				(blur)="onBlur()"
			/>
		</div>
	`,
	host: { class: "block min-w-0" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UiEmailList {
	readonly value = model<string[]>([]);
	readonly inputId = input.required<string>();
	readonly placeholder = input("");
	readonly describedBy = input<string | null>(null);
	readonly invalid = input(false);
	readonly touched = input<boolean | null>(null);
	readonly touch = output<void>();

	private readonly field =
		viewChild.required<ElementRef<HTMLInputElement>>("field");

	protected readonly isFullEmail = isFullEmail;
	protected readonly isFocused = signal(false);
	protected readonly draft = signal("");
	protected readonly tags = computed(() =>
		this.draft() ? this.value().slice(0, -1) : this.value()
	);

	focus() {
		this.field().nativeElement.focus();
	}

	protected write(text: string) {
		const parts = text.split(SEPARATORS);
		const draft = parts.pop() ?? "";
		const tags = [...new Set([...this.tags(), ...parts.filter(Boolean)])];
		this.draft.set(draft);
		this.value.set(draft ? [...tags, draft] : tags);
		this.field().nativeElement.value = draft;
	}

	protected onEnter(event: Event) {
		if (!this.draft() || (event as KeyboardEvent).isComposing) {
			return;
		}
		event.preventDefault();
		this.write(`${this.draft()},`);
	}

	protected onBackspace(event: Event) {
		const last = this.tags().at(-1);
		if (this.draft() || !last) {
			return;
		}
		event.preventDefault();
		this.draft.set(last);
	}

	protected remove(index: number) {
		this.value.update(emails =>
			emails.filter((_, position) => position !== index)
		);
		this.focus();
	}

	protected onBlur() {
		this.isFocused.set(false);
		this.touch.emit();
	}
}
