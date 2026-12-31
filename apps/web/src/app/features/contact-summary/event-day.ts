import { APP_LOCALE } from "../../core/locale/app-locale";
import { todayInSantiago } from "../../shared/utils/month-calendar";

const SHORT_DAY = {
	timeZone: "America/Santiago",
	day: "numeric",
	month: "short"
} as const;
const DAY = new Intl.DateTimeFormat(APP_LOCALE, SHORT_DAY);
const DAY_WITH_YEAR = new Intl.DateTimeFormat(APP_LOCALE, {
	...SHORT_DAY,
	year: "numeric"
});

export function formatEventDay(moment: string): string {
	const date = new Date(moment);
	const isThisYear = todayInSantiago(date).year === todayInSantiago().year;
	return (isThisYear ? DAY : DAY_WITH_YEAR).format(date);
}
