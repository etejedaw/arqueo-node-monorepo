import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { isActive, Router, RouterLink, RouterOutlet } from "@angular/router";

import { AuthService } from "../core/services/auth";
import { ThemeService } from "../core/services/theme";
import { UiButton, UiIconButton, UiToastContainer } from "../shared/ui";
import { PageScroller } from "./page-scroller/page-scroller";
import { SkipLink } from "./skip-link/skip-link";

const NAV_PILL_CLASS =
	"inline-flex min-h-[36px] items-center justify-center gap-[6px] rounded-full border px-[14px] text-sm font-medium no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand tap:min-h-[44px]";

const NAV_PILL_IDLE_CLASS =
	"border-transparent text-fg-secondary hover:bg-surface hover:text-fg";

const NAV_PILL_ACTIVE_CLASS = "border-line-hover bg-surface text-fg";

function navPillClass(active: boolean): string {
	return `${NAV_PILL_CLASS} ${active ? NAV_PILL_ACTIVE_CLASS : NAV_PILL_IDLE_CLASS}`;
}

const NAV_TAB_CLASS =
	"flex min-h-[52px] flex-col items-center justify-center gap-[2px] rounded-card text-caption font-medium no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const NAV_TAB_IDLE_CLASS = "text-fg-secondary hover:text-fg";

const NAV_TAB_ACTIVE_CLASS = "bg-tint text-fg";

function navTabClass(active: boolean): string {
	return `${NAV_TAB_CLASS} ${active ? NAV_TAB_ACTIVE_CLASS : NAV_TAB_IDLE_CLASS}`;
}

@Component({
	selector: "app-layout",
	imports: [
		RouterLink,
		RouterOutlet,
		UiButton,
		UiIconButton,
		UiToastContainer,
		PageScroller,
		SkipLink
	],
	templateUrl: "./layout.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class Layout {
	private readonly auth = inject(AuthService);
	private readonly themeService = inject(ThemeService);
	private readonly router = inject(Router);

	protected readonly user = this.auth.user;
	protected readonly userInitial = computed(
		() => this.user()?.name.trim().charAt(0).toLocaleUpperCase("es") ?? ""
	);
	protected readonly isLoggingOut = signal(false);

	protected readonly isNight = computed(
		() => this.themeService.theme() === "arqueo-noche"
	);
	protected readonly themeToggleLabel = computed(() =>
		this.isNight() ? "Cambiar a modo día" : "Cambiar a modo noche"
	);

	protected readonly isBookActive = isActive("/months", this.router);
	protected readonly isContactsActive = isActive("/contacts", this.router);
	protected readonly bookLinkClass = computed(() =>
		navPillClass(this.isBookActive())
	);
	protected readonly contactsLinkClass = computed(() =>
		navPillClass(this.isContactsActive())
	);
	protected readonly bookTabClass = computed(() =>
		navTabClass(this.isBookActive())
	);
	protected readonly contactsTabClass = computed(() =>
		navTabClass(this.isContactsActive())
	);

	protected toggleTheme() {
		this.themeService.toggle();
	}

	protected logout() {
		if (this.isLoggingOut()) {
			return;
		}
		this.isLoggingOut.set(true);
		this.auth.logout().subscribe();
	}
}
