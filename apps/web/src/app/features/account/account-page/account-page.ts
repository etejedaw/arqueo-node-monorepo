import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";

import { AuthService } from "../../../core/services/auth";
import { UiButton, UiEmptyState, UiSkeleton } from "../../../shared/ui";
import { type AccountSection } from "./account-page.model";

const SECTIONS: readonly AccountSection[] = [
	{ path: "profile", name: "Perfil", icon: "person" },
	{ path: "security", name: "Seguridad", icon: "lock" },
	{ path: "activity", name: "Actividad", icon: "history" },
	{ path: "integrations", name: "Integraciones", icon: "extension" },
	{ path: "users", name: "Usuarios", icon: "group", adminOnly: true },
	{ path: "releases", name: "Novedades", icon: "campaign" }
];

@Component({
	selector: "app-account-page",
	imports: [
		RouterLink,
		RouterLinkActive,
		RouterOutlet,
		UiButton,
		UiEmptyState,
		UiSkeleton
	],
	templateUrl: "./account-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountPage {
	private readonly auth = inject(AuthService);
	private readonly openedWithoutProfile = signal(
		this.auth.user() === null
	).asReadonly();

	protected readonly sections = computed(() =>
		SECTIONS.filter(({ adminOnly }) => !adminOnly || this.auth.isAdmin())
	);
	protected readonly user = this.auth.user;
	protected readonly missingProfile = rxResource({
		params: () => this.openedWithoutProfile() || undefined,
		stream: () => this.auth.loadUser()
	});

	protected retry() {
		this.missingProfile.reload();
	}
}
