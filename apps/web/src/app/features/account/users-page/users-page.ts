import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { forkJoin, type Observable } from "rxjs";

import { APP_LOCALE } from "../../../core/locale/app-locale";
import { type Contact, type UserAccount } from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { ContactLinksService } from "../../../core/services/contact-links";
import { ContactsService } from "../../../core/services/contacts";
import { DialogService } from "../../../core/services/dialog";
import { ToastService } from "../../../core/services/toast";
import { UsersService } from "../../../core/services/users";
import { reportHttpFailure } from "../../../core/utils/http-failure";
import {
	UiActionMenu,
	type UiActionMenuItem,
	UiAlert,
	UiButton,
	UiSkeleton
} from "../../../shared/ui";
import { DeleteUserDialog } from "../components/delete-user-dialog/delete-user-dialog";
import {
	type DeleteUserData,
	type DeleteUserResult
} from "../components/delete-user-dialog/delete-user-dialog.model";
import { LinkContactDialog } from "../components/link-contact-dialog/link-contact-dialog";
import {
	type LinkContactData,
	type LinkContactResult
} from "../components/link-contact-dialog/link-contact-dialog.model";
import { ResetPasswordDialog } from "../components/reset-password-dialog/reset-password-dialog";
import {
	type ResetPasswordData,
	type ResetPasswordResult
} from "../components/reset-password-dialog/reset-password-dialog.model";
import { UserEditor } from "../components/user-editor/user-editor";
import {
	type UserEditorData,
	type UserEditorResult
} from "../components/user-editor/user-editor.model";
import { type RowChange } from "./users-page.model";

const EDIT: UiActionMenuItem = { id: "edit", label: "Editar", icon: "edit" };
const RESET: UiActionMenuItem = {
	id: "reset",
	label: "Resetear contraseña",
	icon: "lock_reset"
};
const LINK: UiActionMenuItem = {
	id: "link",
	label: "Vincular con un contacto",
	icon: "link"
};
const UNLINK: UiActionMenuItem = {
	id: "unlink",
	label: "Desvincular del contacto",
	icon: "link_off"
};
const DEACTIVATE: UiActionMenuItem = {
	id: "deactivate",
	label: "Desactivar",
	icon: "person_off"
};
const REACTIVATE: UiActionMenuItem = {
	id: "reactivate",
	label: "Reactivar",
	icon: "person_add"
};
const DELETE: UiActionMenuItem = {
	id: "delete",
	label: "Borrar",
	icon: "delete",
	tone: "danger",
	separated: true
};
const NAME_ORDER = new Intl.Collator(APP_LOCALE, { sensitivity: "base" });

@Component({
	selector: "app-users-page",
	imports: [UiActionMenu, UiAlert, UiButton, UiSkeleton],
	templateUrl: "./users-page.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsersPage {
	private readonly usersService = inject(UsersService);
	private readonly contactsService = inject(ContactsService);
	private readonly links = inject(ContactLinksService);
	private readonly auth = inject(AuthService);
	private readonly dialogs = inject(DialogService);
	private readonly toast = inject(ToastService);

	protected readonly skeletonRows = [0, 1];
	protected readonly busyIds = signal<ReadonlySet<string>>(new Set());
	protected readonly users = rxResource({
		stream: () => this.usersService.list()
	});
	protected readonly linking = rxResource({
		stream: () =>
			forkJoin({
				contacts: this.contactsService.list("all"),
				links: this.links.list()
			})
	});

	protected readonly rows = computed(() =>
		this.users.hasValue()
			? [...this.users.value()].sort(
					(a, b) =>
						Number(a.deletedAt !== null) -
							Number(b.deletedAt !== null) ||
						NAME_ORDER.compare(a.name, b.name) ||
						a.id.localeCompare(b.id)
				)
			: []
	);
	private readonly contactByUser = computed(() => {
		const contacts = new Map<string, Contact>();
		if (this.linking.hasValue()) {
			const { contacts: all, links } = this.linking.value();
			for (const { contactId, userId } of links) {
				const contact = all.find(({ id }) => id === contactId);
				if (contact) {
					contacts.set(userId, contact);
				}
			}
		}
		return contacts;
	});
	private readonly linkableContacts = computed(() => {
		if (!this.linking.hasValue()) {
			return [];
		}
		const { contacts, links } = this.linking.value();
		const linkedIds = new Set(links.map(({ contactId }) => contactId));
		return contacts.filter(
			({ id, deletedAt }) => deletedAt === null && !linkedIds.has(id)
		);
	});

	protected linkedContactOf({ id }: UserAccount): Contact | null {
		return this.contactByUser().get(id) ?? null;
	}

	protected badgesOf(user: UserAccount): string[] {
		return [
			...(this.isOwn(user) ? ["Tú"] : []),
			...(user.isAdmin ? ["Administrador"] : []),
			...(user.deletedAt ? ["Desactivado"] : [])
		];
	}

	protected actionsOf(user: UserAccount): readonly UiActionMenuItem[] {
		if (this.isOwn(user)) {
			return [EDIT];
		}
		const unlink = this.linkedContactOf(user) ? [UNLINK] : [];
		if (user.deletedAt) {
			return [REACTIVATE, ...unlink, DELETE];
		}
		const canLink = this.linking.hasValue() && unlink.length === 0;
		return [
			EDIT,
			RESET,
			...(canLink ? [LINK] : unlink),
			DEACTIVATE,
			DELETE
		];
	}

	protected onAction(user: UserAccount, action: string) {
		switch (action) {
			case EDIT.id:
				return this.openEditor(user);
			case RESET.id:
				return this.openReset(user);
			case LINK.id:
				return this.openLink(user);
			case UNLINK.id:
				return this.unlink(user);
			case DELETE.id:
				return this.openDelete(user);
			case DEACTIVATE.id:
				return this.change(user, {
					request: this.usersService.deactivate(user.id),
					done: `Desactivaste a ${user.name}. Ya no puede entrar.`,
					failed: "No se pudo desactivar la cuenta. Inténtalo de nuevo."
				});
			case REACTIVATE.id:
				return this.change(user, {
					request: this.usersService.reactivate(user.id),
					done: `Reactivaste a ${user.name}. Entra con su contraseña de antes.`,
					failed: "No se pudo reactivar la cuenta. Inténtalo de nuevo."
				});
		}
	}

	protected openEditor(user: UserAccount | null) {
		this.reloadWhenChanged(
			this.dialogs.open<UserEditorData, UserEditorResult>(UserEditor, {
				data: {
					user,
					isOwnAccount: user !== null && this.isOwn(user),
					linkableContacts: this.linkableContacts()
				}
			}).afterClosed
		);
	}

	protected reload() {
		this.users.reload();
		this.linking.reload();
	}

	private openReset(user: UserAccount) {
		this.reloadWhenChanged(
			this.dialogs.open<ResetPasswordData, ResetPasswordResult>(
				ResetPasswordDialog,
				{ data: { user } }
			).afterClosed
		);
	}

	private openDelete(user: UserAccount) {
		this.reloadWhenChanged(
			this.dialogs.open<DeleteUserData, DeleteUserResult>(
				DeleteUserDialog,
				{ data: { user } }
			).afterClosed
		);
	}

	private openLink(user: UserAccount) {
		this.reloadWhenChanged(
			this.dialogs.open<LinkContactData, LinkContactResult>(
				LinkContactDialog,
				{ data: { user, contacts: this.linkableContacts() } }
			).afterClosed
		);
	}

	private unlink(user: UserAccount) {
		const contact = this.linkedContactOf(user);
		if (contact) {
			this.change(user, {
				request: this.links.unlink(contact.id),
				done: `${user.name} ya no ve lo que tiene contigo.`,
				failed: "No se pudo desvincular la cuenta. Inténtalo de nuevo."
			});
		}
	}

	private change({ id }: UserAccount, { request, done, failed }: RowChange) {
		if (this.busyIds().has(id)) {
			return;
		}
		this.busyIds.update(ids => new Set(ids).add(id));
		request.subscribe({
			next: () => {
				this.toast.success(done);
				this.settle(id);
			},
			error: (error: unknown) => {
				reportHttpFailure(this.toast, error, failed);
				this.settle(id);
			}
		});
	}

	private settle(id: string) {
		this.busyIds.update(
			ids => new Set([...ids].filter(other => other !== id))
		);
		this.reload();
	}

	private reloadWhenChanged(
		closed: Observable<{ changed: boolean } | undefined>
	) {
		closed.subscribe(result => {
			if (result?.changed) {
				this.reload();
			}
		});
	}

	private isOwn({ id }: UserAccount): boolean {
		return id === this.auth.user()?.id;
	}
}
