import type { NoticeRow } from "./notice-row.interface";

export interface TrackedWork<Result> {
	periodId: string;
	readRows: () => Promise<NoticeRow[]>;
	run: () => Promise<Result>;
	reachesFollowing?: (result: Result) => boolean;
}
