import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal
} from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";

import { type Contact } from "../../../core/models";
import { ContactsService } from "../../../core/services/contacts";
import { DialogService } from "../../../core/services/dialog";
import { ToastService } from "../../../core/services/toast";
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
import { ShareContactDialog } from "./components/share-contact-dialog/share-contact-dialog";
import {
	type ShareContactData,
	type ShareContactResult
} from "./components/share-contact-dialog/share-contact-dialog.model";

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

const SHARE_ACTION: UiActionMenuItem = {
	id: "share",
	label: "Compartir en Arqueo",
	icon: "share"
};
const UNSHARE_ACTION: UiActionMenuItem = {
	id: "unshare",
	label: "Dejar de compartir",
	icon: "visibility_off"
};
const UNSHARE_FAILED_MESSAGE =
	"No se pudo dejar de compartir. Inténtalo de nuevo.";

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
	private readonly toast = inject(ToastService);
	private readonly unsharingIds = signal<ReadonlySet<string>>(new Set());
	private readonly chosenView = signal<ContactsView>("active");

	protected readonly skeletonRows = [0, 1, 2];
	protected readonly contacts = rxResource({
		stream: () => this.contactsService.list("all")
	});
	protected readonly status = injectContactStatus({
		settled: () => this.contacts.reload()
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
		const [first, ...rest] =
			contact.deletedAt === null ? ACTIVE_ACTIONS : DEACTIVATED_ACTIONS;
		return [
			first,
			...(contact.sharedByEmail ? [UNSHARE_ACTION] : []),
			...(this.canShare(contact) ? [SHARE_ACTION] : []),
			...rest
		];
	}

	private canShare({ deletedAt, email, sharedByEmail }: Contact): boolean {
		return deletedAt === null && email !== null && !sharedByEmail;
	}

	protected onAction(contact: Contact, action: string) {
		if (action === "edit") {
			this.openEditor(contact);
		} else if (action === "delete") {
			this.confirmDelete(contact);
		} else if (action === SHARE_ACTION.id) {
			this.openShare(contact);
		} else if (action === UNSHARE_ACTION.id) {
			this.unshare(contact);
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

	private openShare(contact: Contact) {
		this.dialogs
			.open<ShareContactData, ShareContactResult>(ShareContactDialog, {
				data: { contact }
			})
			.afterClosed.subscribe(result => {
				if (result?.changed) {
					this.contacts.reload();
				}
			});
	}

	private unshare({ id, name }: Contact) {
		if (this.unsharingIds().has(id)) {
			return;
		}
		this.unsharingIds.update(ids => new Set(ids).add(id));
		this.contactsService.unshare(id).subscribe({
			next: () => {
				this.finishUnsharing(id);
				this.toast.success(
					`Dejaste de compartir con ${name}. Ya no ve lo que tiene contigo.`
				);
			},
			error: (error: unknown) => {
				this.finishUnsharing(id);
				reportHttpFailure(this.toast, error, UNSHARE_FAILED_MESSAGE);
			}
		});
	}

	private finishUnsharing(id: string) {
		this.unsharingIds.update(
			ids => new Set([...ids].filter(other => other !== id))
		);
		this.contacts.reload();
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
