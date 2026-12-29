import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { forkJoin } from "rxjs";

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
	UiButton,
	UiEmptyState,
	UiIconButton,
	UiSegmentedControl,
	type UiSegmentedOption,
	UiSkeleton
} from "../../../shared/ui";
import { injectContactStatus } from "../inject-contact-status";
import { ContactEditor } from "./components/contact-editor/contact-editor";
import {
	type ContactEditorData,
	type ContactEditorResult
} from "./components/contact-editor/contact-editor.model";
import { DeleteContactDialog } from "./components/delete-contact-dialog/delete-contact-dialog";
import {
	type DeleteContactData,
	type DeleteContactResult
} from "./components/delete-contact-dialog/delete-contact-dialog.model";
import { LinkAccountDialog } from "./components/link-account-dialog/link-account-dialog";
import {
	type LinkAccountData,
	type LinkAccountResult
} from "./components/link-account-dialog/link-account-dialog.model";

type ContactsView = "active" | "deactivated";

const ACTIVE_ACTIONS: readonly UiActionMenuItem[] = [
	{ id: "edit", label: "Editar", icon: "edit" },
	{ id: "toggle", label: "Desactivar", icon: "person_off" }
];
const DEACTIVATED_ACTIONS: readonly UiActionMenuItem[] = [
	{ id: "toggle", label: "Reactivar", icon: "person_add" },
	{
		id: "delete",
		label: "Eliminar",
		icon: "delete",
		tone: "danger",
		separated: true
	}
];

const LINK_ACTION: UiActionMenuItem = {
	id: "link",
	label: "Vincular con una cuenta",
	icon: "link"
};
const UNLINK_ACTION: UiActionMenuItem = {
	id: "unlink",
	label: "Desvincular de su cuenta",
	icon: "link_off"
};
const UNLINK_FAILED_MESSAGE =
	"No se pudo desvincular el contacto. Inténtalo de nuevo.";

@Component({
	selector: "app-contacts-page",
	imports: [
		UiActionMenu,
		UiButton,
		UiEmptyState,
		UiIconButton,
		UiSegmentedControl,
		UiSkeleton
	],
	templateUrl: "./contacts-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ContactsPage {
	private readonly contactsService = inject(ContactsService);
	private readonly dialogs = inject(DialogService);
	private readonly links = inject(ContactLinksService);
	private readonly users = inject(UsersService);
	private readonly auth = inject(AuthService);
	private readonly toast = inject(ToastService);
	private readonly unlinkingIds = signal<ReadonlySet<string>>(new Set());
	private readonly chosenView = signal<ContactsView>("active");

	protected readonly skeletonRows = [0, 1, 2];
	protected readonly contacts = rxResource({
		stream: () => this.contactsService.list("all")
	});
	protected readonly status = injectContactStatus({
		settled: () => this.contacts.reload()
	});

	private readonly linking = rxResource({
		params: () => this.auth.isAdmin() || undefined,
		stream: () =>
			forkJoin({ users: this.users.list(), links: this.links.list() })
	});
	private readonly accountByContact = computed(() => {
		const accounts = new Map<string, UserAccount>();
		if (this.linking.hasValue()) {
			const { users, links } = this.linking.value();
			for (const { contactId, userId } of links) {
				const account = users.find(({ id }) => id === userId);
				if (account) {
					accounts.set(contactId, account);
				}
			}
		}
		return accounts;
	});
	private readonly linkableAccounts = computed(() => {
		if (!this.linking.hasValue()) {
			return [];
		}
		const { users, links } = this.linking.value();
		const unavailableIds = new Set([
			this.auth.user()?.id,
			...links.map(({ userId }) => userId)
		]);
		return users.filter(
			({ id, deletedAt }) => deletedAt === null && !unavailableIds.has(id)
		);
	});

	private readonly all = computed(() =>
		this.contacts.hasValue() ? this.contacts.value() : []
	);
	private readonly active = computed(() =>
		this.all().filter(contact => contact.deletedAt === null)
	);
	private readonly deactivated = computed(() =>
		this.all().filter(contact => contact.deletedAt !== null)
	);

	protected readonly hasContacts = computed(() => this.all().length > 0);
	protected readonly hasDeactivated = computed(
		() => this.deactivated().length > 0
	);
	protected readonly view = computed<ContactsView>(() =>
		this.hasDeactivated() ? this.chosenView() : "active"
	);
	protected readonly shown = computed(() =>
		this.view() === "active" ? this.active() : this.deactivated()
	);
	protected readonly viewOptions = computed(
		(): readonly UiSegmentedOption<ContactsView>[] => [
			{ value: "active", label: "Activos", count: this.active().length },
			{
				value: "deactivated",
				label: "Desactivados",
				count: this.deactivated().length
			}
		]
	);

	protected chooseView(view: ContactsView) {
		this.chosenView.set(view);
	}

	protected detailsOf({ alias, email }: Contact): string {
		return [alias, email].filter(Boolean).join(" · ");
	}

	protected actionsOf(contact: Contact): readonly UiActionMenuItem[] {
		const isActive = contact.deletedAt === null;
		const [first, ...rest] = isActive
			? ACTIVE_ACTIONS
			: DEACTIVATED_ACTIONS;
		if (this.accountOf(contact)) {
			return [first, UNLINK_ACTION, ...rest];
		}
		return isActive && this.linking.hasValue()
			? [first, LINK_ACTION, ...rest]
			: [first, ...rest];
	}

	protected accountOf({ id }: Contact): UserAccount | null {
		return this.accountByContact().get(id) ?? null;
	}

	protected onAction(contact: Contact, action: string) {
		if (action === "edit") {
			this.openEditor(contact);
		} else if (action === "delete") {
			this.confirmDelete(contact);
		} else if (action === LINK_ACTION.id) {
			this.openLink(contact);
		} else if (action === UNLINK_ACTION.id) {
			this.unlink(contact);
		} else {
			this.status.toggle(contact);
		}
	}

	protected openEditor(contact: Contact | null = null) {
		this.dialogs
			.open<ContactEditorData, ContactEditorResult>(ContactEditor, {
				data: { contact }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.contacts.reload();
				}
			});
	}

	private openLink(contact: Contact) {
		this.dialogs
			.open<LinkAccountData, LinkAccountResult>(LinkAccountDialog, {
				data: { contact, accounts: this.linkableAccounts() }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.reloadWithLinks();
				}
			});
	}

	private unlink({ id, name }: Contact) {
		if (this.unlinkingIds().has(id)) {
			return;
		}
		this.unlinkingIds.update(ids => new Set(ids).add(id));
		this.links.unlink(id).subscribe({
			next: () => {
				this.finishUnlinking(id);
				this.toast.success(
					`Desvinculaste a ${name}. Ya no ve lo que tiene contigo.`
				);
			},
			error: (error: unknown) => {
				this.finishUnlinking(id);
				reportHttpFailure(this.toast, error, UNLINK_FAILED_MESSAGE);
			}
		});
	}

	private finishUnlinking(id: string) {
		this.unlinkingIds.update(
			ids => new Set([...ids].filter(other => other !== id))
		);
		this.reloadWithLinks();
	}

	private reloadWithLinks() {
		this.contacts.reload();
		this.linking.reload();
	}

	private confirmDelete(contact: Contact) {
		this.dialogs
			.open<DeleteContactData, DeleteContactResult>(DeleteContactDialog, {
				data: { contact }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.contacts.reload();
				}
			});
	}

	protected retry() {
		this.contacts.reload();
	}
}
