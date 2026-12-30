import {
	type ActivityEvent,
	type SecurityChangedField,
	type SecurityEventType
} from "../../core/models";
import { type SecurityEventLook } from "./security-event-text.model";

const LOOKS: Readonly<Record<SecurityEventType, SecurityEventLook>> = {
	login_succeeded: {
		filterLabel: "Inicios de sesión",
		icon: "login",
		tone: "neutral"
	},
	login_failed: {
		filterLabel: "Intentos fallidos",
		icon: "report_gmailerrorred",
		tone: "warning"
	},
	login_locked: {
		filterLabel: "Bloqueos por intentos",
		icon: "lock_clock",
		tone: "warning"
	},
	refresh_token_reused: {
		filterLabel: "Alertas de sesión copiada",
		icon: "gpp_maybe",
		tone: "danger"
	},
	password_changed: {
		filterLabel: "Cambios de contraseña",
		icon: "password",
		tone: "neutral"
	},
	password_link_requested: {
		filterLabel: "Enlaces de contraseña pedidos",
		icon: "forward_to_inbox",
		tone: "neutral"
	},
	password_recovered: {
		filterLabel: "Contraseñas recuperadas",
		icon: "key",
		tone: "neutral"
	},
	session_closed: {
		filterLabel: "Una sesión cerrada",
		icon: "logout",
		tone: "neutral"
	},
	other_sessions_closed: {
		filterLabel: "Otras sesiones cerradas",
		icon: "logout",
		tone: "neutral"
	},
	all_sessions_closed: {
		filterLabel: "Todas las sesiones cerradas",
		icon: "logout",
		tone: "neutral"
	},
	app_connected: {
		filterLabel: "Apps conectadas",
		icon: "extension",
		tone: "neutral"
	},
	app_disconnected: {
		filterLabel: "Apps desconectadas",
		icon: "extension_off",
		tone: "neutral"
	},
	user_created: {
		filterLabel: "Cuentas creadas",
		icon: "person_add",
		tone: "neutral"
	},
	user_updated: {
		filterLabel: "Datos de la cuenta cambiados",
		icon: "manage_accounts",
		tone: "neutral"
	},
	password_reset: {
		filterLabel: "Contraseñas reseteadas",
		icon: "lock_reset",
		tone: "neutral"
	},
	user_deactivated: {
		filterLabel: "Cuentas desactivadas",
		icon: "person_off",
		tone: "neutral"
	},
	user_reactivated: {
		filterLabel: "Cuentas reactivadas",
		icon: "how_to_reg",
		tone: "neutral"
	},
	user_deleted: {
		filterLabel: "Cuentas borradas",
		icon: "person_remove",
		tone: "neutral"
	}
};

const OWN_TITLES: Readonly<Record<SecurityEventType, string>> = {
	login_succeeded: "Iniciaste sesión",
	login_failed: "Intento fallido de iniciar sesión",
	login_locked: "Ingreso bloqueado por demasiados intentos",
	refresh_token_reused: "Alguien pudo haber copiado tu sesión",
	password_changed: "Cambiaste tu contraseña",
	password_link_requested: "Se pidió un enlace para recuperar tu contraseña",
	password_recovered: "Elegiste una contraseña nueva con un enlace",
	session_closed: "Cerraste una sesión",
	other_sessions_closed: "Cerraste tus otras sesiones",
	all_sessions_closed: "Cerraste todas tus sesiones",
	app_connected: "Conectaste",
	app_disconnected: "Desconectaste",
	user_created: "Se creó tu cuenta",
	user_updated: "Se cambiaron los datos de tu cuenta",
	password_reset: "Se reseteó tu contraseña",
	user_deactivated: "Se desactivó tu cuenta",
	user_reactivated: "Se reactivó tu cuenta",
	user_deleted: "Se borró tu cuenta"
};

const AUDITED_TITLES: Readonly<Record<SecurityEventType, string>> = {
	login_succeeded: "Inicio de sesión",
	login_failed: "Intento fallido de iniciar sesión",
	login_locked: "Ingreso bloqueado por demasiados intentos",
	refresh_token_reused: "Alguien pudo haber copiado una sesión",
	password_changed: "Cambio de contraseña",
	password_link_requested: "Enlace para recuperar la contraseña pedido",
	password_recovered: "Contraseña nueva elegida con un enlace",
	session_closed: "Cierre de una sesión",
	other_sessions_closed: "Cierre de las otras sesiones",
	all_sessions_closed: "Cierre de todas las sesiones",
	app_connected: "App conectada:",
	app_disconnected: "App desconectada:",
	user_created: "Creación de una cuenta",
	user_updated: "Cambio en los datos de una cuenta",
	password_reset: "Reseteo de contraseña",
	user_deactivated: "Desactivación de una cuenta",
	user_reactivated: "Reactivación de una cuenta",
	user_deleted: "Borrado de una cuenta"
};

const FIELD_NAMES: Readonly<Record<SecurityChangedField, string>> = {
	name: "nombre",
	email: "email",
	role: "rol"
};

const FIELD_LIST = new Intl.ListFormat("es", { type: "conjunction" });
const UNKNOWN_APP = "una app";

export const OWN_REUSE_ADVICE =
	"Se volvió a usar una copia antigua de tu sesión, así que cerramos todas. Si no reconoces este dispositivo, cambia tu contraseña.";
export const AUDITED_REUSE_ADVICE =
	"Se volvió a usar una copia antigua de una sesión, así que cerramos todas las de la cuenta. Si la persona no reconoce este dispositivo, resetea su contraseña.";

export const SECURITY_EVENT_TYPES = Object.keys(LOOKS) as SecurityEventType[];

export function securityEventLook(type: SecurityEventType): SecurityEventLook {
	return LOOKS[type];
}

export function ownEventTitle(event: ActivityEvent): string {
	return withDetail(OWN_TITLES[event.type], event);
}

export function auditedEventTitle(event: ActivityEvent): string {
	return withDetail(AUDITED_TITLES[event.type], event);
}

function withDetail(
	title: string,
	{ type, appName, appHost, changedFields }: ActivityEvent
): string {
	if (type === "app_connected" || type === "app_disconnected") {
		const host = appHost && appHost !== appName ? ` (${appHost})` : "";
		return `${title} ${appName ?? UNKNOWN_APP}${host}`;
	}
	return changedFields?.length
		? `${title}: ${FIELD_LIST.format(changedFields.map(field => FIELD_NAMES[field]))}`
		: title;
}
