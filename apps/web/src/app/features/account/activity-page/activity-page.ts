import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	type ElementRef,
	inject,
	linkedSignal,
	signal,
	viewChild
} from "@angular/core";
import { rxResource, takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { type Observable } from "rxjs";

import {
	type ActivityEvent,
	type SecurityEventPage,
	type SecurityEventType
} from "../../../core/models";
import { AuthService } from "../../../core/services/auth";
import { ToastService } from "../../../core/services/toast";
import { UsersService } from "../../../core/services/users";
import { reportHttpFailure } from "../../../core/utils/http-failure";
import {
	UiAlert,
	UiButton,
	UiDatePicker,
	UiFieldLabel,
	UiSegmentedControl,
	type UiSegmentedOption,
	UiSelect,
	type UiSelectOption,
	UiSkeleton
} from "../../../shared/ui";
import { todayInSantiago } from "../../../shared/utils/month-calendar";
import { ActivityEventRow } from "../components/activity-event/activity-event";
import {
	SECURITY_EVENT_TYPES,
	securityEventLook
} from "../security-event-text";
import { SecurityEventsService } from "../security-events";
import {
	type ActivityQuery,
	type ActivityScope,
	type LoadedActivity
} from "./activity-page.model";

const NO_FILTERS = { type: "", from: "", to: "", userId: "" } as const;
const SCOPES: readonly UiSegmentedOption<ActivityScope>[] = [
	{ value: "own", label: "Mi cuenta" },
	{ value: "all", label: "Todas las cuentas" }
];
const LOAD_MORE_FAILED_MESSAGE =
	"No se pudo cargar más actividad. Inténtalo de nuevo.";

function todayValue(): string {
	const { year, month, day } = todayInSantiago();
	return [year, month, day]
		.map(part => String(part).padStart(2, "0"))
		.join("-");
}

@Component({
	selector: "app-activity-page",
	imports: [
		ActivityEventRow,
		UiAlert,
		UiButton,
		UiDatePicker,
		UiFieldLabel,
		UiSegmentedControl,
		UiSelect,
		UiSkeleton
	],
	templateUrl: "./activity-page.html",
	host: { class: "block" },
	changeDetection: ChangeDetectionStrategy.OnPush
})
export class ActivityPage {
	private readonly securityEvents = inject(SecurityEventsService);
	private readonly users = inject(UsersService);
	private readonly toast = inject(ToastService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly list = viewChild<ElementRef<HTMLElement>>("list");

	protected readonly isAdmin = inject(AuthService).isAdmin;
	protected readonly scopes = SCOPES;
	protected readonly today = todayValue();
	protected readonly placeholders = [1, 2, 3];
	protected readonly query = signal<ActivityQuery>({
		...NO_FILTERS,
		scope: "own"
	});
	protected readonly showsAll = computed(() => this.query().scope === "all");
	protected readonly hasFilters = computed(() => {
		const { type, from, to, userId } = this.query();
		return !!(type || from || to || userId);
	});
	protected readonly description = computed(() =>
		this.showsAll()
			? "Ingresos y cambios de seguridad de todas las cuentas. No incluye las finanzas de nadie."
			: "Ingresos y cambios de seguridad de tu cuenta. Si algo no lo hiciste tú, cambia tu contraseña."
	);
	protected readonly emptyHint = computed(() =>
		this.hasFilters()
			? "No hay actividad con esos filtros. Prueba con otro tipo o con más días."
			: "Todavía no hay actividad. Aquí verás los próximos ingresos y cambios de seguridad."
	);
	protected readonly typeOptions = computed<UiSelectOption[]>(() => [
		{ value: "", label: "Todos" },
		...SECURITY_EVENT_TYPES.filter(
			type => this.showsAll() || type !== "user_deleted"
		).map(type => ({
			value: type,
			label: securityEventLook(type).filterLabel
		}))
	]);

	protected readonly accounts = rxResource({
		params: () => this.showsAll() || undefined,
		stream: () => this.users.list()
	});
	protected readonly accountOptions = computed<UiSelectOption[]>(() => [
		{ value: "", label: "Todas" },
		...[...(this.accounts.hasValue() ? this.accounts.value() : [])]
			.sort((a, b) => a.name.localeCompare(b.name, "es"))
			.map(({ id, name, email, deletedAt }) => ({
				value: id,
				label: `${name} (${email})${deletedAt ? " · desactivada" : ""}`
			}))
	]);

	protected readonly firstPage = rxResource({
		params: () => this.query(),
		stream: ({ params }) => this.load(params)
	});
	protected readonly loaded = linkedSignal<LoadedActivity | null>(() =>
		this.firstPage.hasValue() ? this.firstPage.value() : null
	);
	protected readonly countLabel = computed(() => {
		const count = this.loaded()?.events.length ?? 0;
		return count === 1
			? "Se muestra 1 registro"
			: `Se muestran ${count} registros`;
	});
	protected readonly isLoadingMore = linkedSignal({
		source: () => this.query(),
		computation: () => false
	});

	protected changeScope(scope: ActivityScope) {
		this.query.update(query => ({
			...query,
			scope,
			userId: "",
			type: query.type === "user_deleted" ? "" : query.type
		}));
	}

	protected filterByType(type: string) {
		this.query.update(query => ({
			...query,
			type: type as SecurityEventType | ""
		}));
	}

	protected filterBy(changes: Partial<ActivityQuery>) {
		this.query.update(query => ({ ...query, ...changes }));
	}

	protected clearFilters() {
		this.query.update(({ scope }) => ({ ...NO_FILTERS, scope }));
	}

	protected reload() {
		this.firstPage.reload();
	}

	protected loadMore() {
		const query = this.query();
		const cursor = this.loaded()?.nextCursor;
		if (!cursor || this.isLoadingMore()) {
			return;
		}
		this.isLoadingMore.set(true);
		this.load(query, cursor)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: page => {
					if (this.query() === query) {
						this.append(page);
					}
				},
				error: (error: unknown) => {
					if (this.query() === query) {
						this.isLoadingMore.set(false);
						reportHttpFailure(
							this.toast,
							error,
							LOAD_MORE_FAILED_MESSAGE
						);
					}
				}
			});
	}

	private append({ events, nextCursor }: SecurityEventPage) {
		this.isLoadingMore.set(false);
		this.loaded.update(loaded => ({
			events: [...(loaded?.events ?? []), ...events],
			nextCursor
		}));
		if (!nextCursor) {
			this.list()?.nativeElement.focus();
		}
	}

	private load(
		{ scope, userId, type, from, to }: ActivityQuery,
		cursor?: string
	): Observable<SecurityEventPage<ActivityEvent>> {
		const filters = { type, from, to };
		return scope === "all"
			? this.securityEvents.listAll(filters, userId, cursor)
			: this.securityEvents.listOwn(filters, cursor);
	}
}
