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
		return contact.deletedAt === null
			? ACTIVE_ACTIONS
			: DEACTIVATED_ACTIONS;
	}

	protected onAction(contact: Contact, action: string) {
		if (action === "edit") {
			this.openEditor(contact);
		} else if (action === "delete") {
			this.confirmDelete(contact);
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
