import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	inject,
	signal
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { isActive, Router, RouterLink, RouterOutlet } from "@angular/router";
import { catchError, EMPTY } from "rxjs";

import { AmountsService } from "../core/services/amounts";
import { AuthService } from "../core/services/auth";
import { DebtsService } from "../core/services/debts";
import { ThemeService } from "../core/services/theme";
import { UiButton, UiIconButton, UiToastContainer } from "../shared/ui";
import { PageScroller } from "./page-scroller/page-scroller";
import { ReleaseNotice } from "./release-notice/release-notice";
import { SiteFooter } from "./site-footer/site-footer";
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

const ACCOUNT_LINK_CLASS =
	"group flex min-w-0 items-center gap-[10px] rounded-full border bg-surface py-[3px] pr-[3px] pl-[14px] text-fg no-underline transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand tap:min-h-[44px] tap:min-w-[44px] max-sm:shrink-0 max-sm:justify-center max-sm:border-0 max-sm:bg-transparent max-sm:p-0";

const ACCOUNT_LINK_IDLE_CLASS = "border-line-hover";

const ACCOUNT_LINK_ACTIVE_CLASS = "border-brand";

function accountLinkClass(active: boolean): string {
	return `${ACCOUNT_LINK_CLASS} ${active ? ACCOUNT_LINK_ACTIVE_CLASS : ACCOUNT_LINK_IDLE_CLASS}`;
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
		ReleaseNotice,
		SiteFooter,
		SkipLink
	],
	templateUrl: "./layout.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class Layout {
	private readonly auth = inject(AuthService);
	private readonly themeService = inject(ThemeService);
	private readonly router = inject(Router);
	private readonly amounts = inject(AmountsService);
	private readonly debts = inject(DebtsService);

	protected readonly user = this.auth.user;
	protected readonly userInitial = computed(
		() => this.user()?.name.trim().charAt(0).toLocaleUpperCase("es") ?? ""
	);
	protected readonly isAdmin = this.auth.isAdmin;
	protected readonly isLoggingOut = signal(false);

	protected readonly hasCreditors = this.debts.hasCreditors;

	protected readonly amountsHidden = this.amounts.hidden;
	protected readonly amountsToggleLabel = computed(() =>
		this.amountsHidden() ? "Mostrar montos" : "Ocultar montos"
	);

	protected readonly isNight = computed(
		() => this.themeService.theme() === "arqueo-noche"
	);
	protected readonly themeToggleLabel = computed(() =>
		this.isNight() ? "Cambiar a modo día" : "Cambiar a modo noche"
	);

	protected readonly isBookActive = isActive("/months", this.router);
	protected readonly isContactsActive = isActive("/contacts", this.router);
	protected readonly isDebtsActive = isActive("/debts", this.router);
	protected readonly isAccountActive = isActive("/account", this.router);
	protected readonly accountLinkClass = computed(() =>
		accountLinkClass(this.isAccountActive())
	);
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

	protected readonly debtsLinkClass = computed(() =>
		navPillClass(this.isDebtsActive())
	);
	protected readonly debtsTabClass = computed(() =>
		navTabClass(this.isDebtsActive())
	);

	constructor() {
		this.debts
			.loadCreditors()
			.pipe(
				takeUntilDestroyed(),
				catchError(() => EMPTY)
			)
			.subscribe();
		inject(DestroyRef).onDestroy(() => this.debts.forgetCreditors());
	}

	protected toggleAmounts() {
		this.amounts.toggle();
	}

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
