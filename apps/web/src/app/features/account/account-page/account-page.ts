import {
	ChangeDetectionStrategy,
	Component,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { RouterLink } from "@angular/router";

import { AuthService } from "../../../core/services/auth";
import { UiButton, UiEmptyState, UiSkeleton } from "../../../shared/ui";
import { ConnectedApps } from "../components/connected-apps/connected-apps";
import { PasswordForm } from "../components/password-form/password-form";
import { ProfileForm } from "../components/profile-form/profile-form";

@Component({
	selector: "app-account-page",
	imports: [
		ConnectedApps,
		PasswordForm,
		ProfileForm,
		RouterLink,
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

	protected readonly user = this.auth.user;
	protected readonly missingProfile = rxResource({
		params: () => this.openedWithoutProfile() || undefined,
		stream: () => this.auth.loadUser()
	});

	protected retry() {
		this.missingProfile.reload();
	}
}
