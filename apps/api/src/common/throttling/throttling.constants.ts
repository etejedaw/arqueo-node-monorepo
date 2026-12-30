import { minutes } from "@nestjs/throttler";

export const GLOBAL_THROTTLER = "default";
export const LOGIN_THROTTLER = "login";
export const REFRESH_THROTTLER = "refresh";
export const PASSWORD_CHANGE_THROTTLER = "password-change";
export const SUMMARY_EMAIL_THROTTLER = "summary-email";
export const PASSWORD_LINK_THROTTLER = "password-link";

export const GLOBAL_LIMIT = {
	name: GLOBAL_THROTTLER,
	ttl: minutes(1),
	limit: 300
};

export const LOGIN_LIMIT = {
	name: LOGIN_THROTTLER,
	ttl: minutes(1),
	limit: 5,
	blockDuration: minutes(15)
};

export const REFRESH_LIMIT = {
	name: REFRESH_THROTTLER,
	ttl: minutes(1),
	limit: 30
};

export const PASSWORD_CHANGE_LIMIT = {
	name: PASSWORD_CHANGE_THROTTLER,
	ttl: minutes(15),
	limit: 3
};

export const SUMMARY_EMAIL_LIMIT = {
	name: SUMMARY_EMAIL_THROTTLER,
	ttl: minutes(15),
	limit: 10
};

export const PASSWORD_LINK_LIMIT = {
	name: PASSWORD_LINK_THROTTLER,
	ttl: minutes(15),
	limit: 5
};
