import {
	type ActivityEvent,
	type SecurityEventFilters
} from "../../../core/models";

export type ActivityScope = "own" | "all";

export interface ActivityQuery extends SecurityEventFilters {
	scope: ActivityScope;
	userId: string;
}

export interface LoadedActivity {
	events: ActivityEvent[];
	nextCursor: string | null;
}
