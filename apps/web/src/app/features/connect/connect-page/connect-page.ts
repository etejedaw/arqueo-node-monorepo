import { HttpErrorResponse } from "@angular/common/http";
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	inject,
	signal
} from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";

import { type ConnectionScope } from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { errorMessage } from "../../../core/utils/error-messages";
import {
	UiAlert,
	UiButton,
	UiEmptyState,
	UiSegmentedControl,
	type UiSegmentedOption,
	UiSkeleton
} from "../../../shared/ui";
import { ConnectService } from "../connect";

const DECISION_FAILED_MESSAGE =
	"No pudimos completar la conexión. Inténtalo de nuevo en un momento.";

const SCOPE_LABELS: Record<ConnectionScope, string> = {
	"finances:read": "Ver tus meses, asientos, contactos y resúmenes",
	"finances:write":
		"Crear meses y contactos, y anotar, editar y eliminar asientos y ajustes"
};

type AccessLevel = "read" | "write";

const ACCESS_OPTIONS: UiSegmentedOption<AccessLevel>[] = [
	{ value: "read", label: "Solo ver" },
	{ value: "write", label: "Ver y modificar" }
];

@Component({
	selector: "app-connect-page",
	imports: [
		RouterLink,
		UiAlert,
		UiButton,
		UiEmptyState,
		UiSegmentedControl,
		UiSkeleton
	],
	templateUrl: "./connect-page.html",
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConnectPage {
	private readonly connect = inject(ConnectService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly uid =
		inject(ActivatedRoute).snapshot.paramMap.get("uid") ?? "";

	protected readonly user = inject(AuthService).user;
	protected readonly request = rxResource({
		stream: () => this.connect.find(this.uid)
	});
	protected readonly isInvalid = computed(() => {
		const error = this.request.error();
		return error instanceof HttpErrorResponse && error.status === 404;
	});
	protected readonly accessOptions = ACCESS_OPTIONS;
	protected readonly access = signal<AccessLevel>("write");
	private readonly requestedScopes = computed(() =>
		this.request.hasValue() ? this.request.value().scopes : []
	);
	protected readonly canAskForChanges = computed(() =>
		this.requestedScopes().includes("finances:write")
	);
	protected readonly allowsChanges = computed(
		() => this.canAskForChanges() && this.access() === "write"
	);
	protected readonly permissions = computed(() =>
		this.requestedScopes()
			.filter(scope => scope !== "finances:write" || this.allowsChanges())
			.map(scope => SCOPE_LABELS[scope])
	);
	protected readonly pendingDecision = signal<"approve" | "deny" | null>(
		null
	);
	protected readonly decisionError = signal("");

	protected retry() {
		this.request.reload();
	}

	protected decide(decision: "approve" | "deny") {
		if (this.pendingDecision()) {
			return;
		}
		this.pendingDecision.set(decision);
		this.decisionError.set("");

		const response =
			decision === "approve"
				? this.connect.approve(this.uid, this.allowsChanges())
				: this.connect.deny(this.uid);
		response.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: ({ redirectTo }) => this.connect.leaveTo(redirectTo),
			error: (error: unknown) => {
				this.pendingDecision.set(null);
				this.decisionError.set(
					errorMessage(error, DECISION_FAILED_MESSAGE)
				);
			}
		});
	}
}
