import { DOCUMENT, inject, Injectable, signal } from "@angular/core";

export type Theme = "arqueo-dia" | "arqueo-noche";

export const THEME_STORAGE_KEY = "arqueo-theme";

const THEME_COLORS: Readonly<Record<Theme, string>> = {
	"arqueo-dia": "#F6F4EF",
	"arqueo-noche": "#141413"
};

function isTheme(value: unknown): value is Theme {
	return value === "arqueo-dia" || value === "arqueo-noche";
}

@Injectable({ providedIn: "root" })
export class ThemeService {
	private readonly document = inject(DOCUMENT);
	private readonly themeState = signal<Theme>(this.readStoredTheme());

	readonly theme = this.themeState.asReadonly();

	constructor() {
		this.apply(this.themeState());
	}

	toggle() {
		const next: Theme =
			this.themeState() === "arqueo-dia" ? "arqueo-noche" : "arqueo-dia";
		this.themeState.set(next);
		this.apply(next);
		this.store(next);
	}

	private apply(theme: Theme) {
		this.document.documentElement.dataset["theme"] = theme;
		this.document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute("content", THEME_COLORS[theme]);
	}

	private readStoredTheme(): Theme {
		try {
			const stored =
				this.document.defaultView?.localStorage.getItem(
					THEME_STORAGE_KEY
				);
			return isTheme(stored) ? stored : "arqueo-dia";
		} catch {
			return "arqueo-dia";
		}
	}

	private store(theme: Theme) {
		try {
			this.document.defaultView?.localStorage.setItem(
				THEME_STORAGE_KEY,
				theme
			);
		} catch {
			return;
		}
	}
}
