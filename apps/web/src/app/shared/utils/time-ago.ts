import { APP_LOCALE } from "../../core/locale/app-locale";

const RELATIVE_TIME = new Intl.RelativeTimeFormat(APP_LOCALE, {
	numeric: "always"
});
const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export function timeAgo(moment: string, now = Date.now()): string {
	const minutes = Math.floor((now - new Date(moment).getTime()) / MINUTE_MS);
	if (minutes < 1) {
		return "hace un momento";
	}
	if (minutes < MINUTES_PER_HOUR) {
		return RELATIVE_TIME.format(-minutes, "minute");
	}
	const hours = Math.floor(minutes / MINUTES_PER_HOUR);
	return hours < HOURS_PER_DAY
		? RELATIVE_TIME.format(-hours, "hour")
		: RELATIVE_TIME.format(-Math.floor(hours / HOURS_PER_DAY), "day");
}
