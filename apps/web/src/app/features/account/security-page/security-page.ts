import { ChangeDetectionStrategy, Component } from "@angular/core";

import { PasswordForm } from "../components/password-form/password-form";
import { SessionsList } from "../components/sessions-list/sessions-list";

@Component({
	selector: "app-security-page",
	imports: [PasswordForm, SessionsList],
	template: `
		<app-password-form (changed)="sessionsList.reload()" />
		<app-sessions-list #sessionsList />
	`,
	host: { class: "flex flex-col gap-5" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class SecurityPage {}
