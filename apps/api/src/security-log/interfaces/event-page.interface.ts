export interface EventPage<T> {
	events: T[];
	nextCursor: string | null;
}
