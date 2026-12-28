import { DOCUMENT, inject, Injectable, signal } from "@angular/core";

import { type SectionRef } from "./collapsed-sections.model";

export const COLLAPSED_SECTIONS_STORAGE_KEY = "arqueo-collapsed-sections";

function keyOf({ type, code }: SectionRef): string {
	return `${type}:${code}`;
}

@Injectable({ providedIn: "root" })
export class CollapsedSectionsService {
	private readonly document = inject(DOCUMENT);
	private readonly collapsedKeys = signal<ReadonlySet<string>>(
		this.readStoredKeys()
	);

	isCollapsed(section: SectionRef): boolean {
		return this.collapsedKeys().has(keyOf(section));
	}

	toggle(section: SectionRef) {
		if (this.isCollapsed(section)) {
			this.expand([section]);
		} else {
			this.collapse([section]);
		}
	}

	collapse(sections: readonly SectionRef[]) {
		this.save(new Set([...this.collapsedKeys(), ...sections.map(keyOf)]));
	}

	expand(sections: readonly SectionRef[]) {
		const expanded = new Set(sections.map(keyOf));
		this.save(
			new Set([...this.collapsedKeys()].filter(key => !expanded.has(key)))
		);
	}

	private save(keys: ReadonlySet<string>) {
		this.collapsedKeys.set(keys);
		try {
			this.document.defaultView?.localStorage.setItem(
				COLLAPSED_SECTIONS_STORAGE_KEY,
				JSON.stringify([...keys])
			);
		} catch {
			return;
		}
	}

	private readStoredKeys(): ReadonlySet<string> {
		try {
			const stored: unknown = JSON.parse(
				this.document.defaultView?.localStorage.getItem(
					COLLAPSED_SECTIONS_STORAGE_KEY
				) ?? "[]"
			);
			return new Set(
				Array.isArray(stored)
					? stored.filter(key => typeof key === "string")
					: []
			);
		} catch {
			return new Set();
		}
	}
}
