import { HttpErrorResponse } from "@angular/common/http";

import { apiErrorBody } from "./api-error";

export const NETWORK_ERROR_MESSAGE =
	"No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

export const ERROR_MESSAGES: Readonly<Record<string, string>> = {
	BAD_REQUEST: "La solicitud no es válida.",
	UNAUTHORIZED: "Tu sesión expiró. Vuelve a iniciar sesión.",
	FORBIDDEN: "No tienes permiso para hacer esto.",
	NOT_FOUND: "No encontramos lo que buscas.",
	PAYLOAD_TOO_LARGE: "Los datos enviados son demasiado grandes.",
	UNSUPPORTED_MEDIA_TYPE: "La solicitud no tiene un formato válido.",
	TOO_MANY_REQUESTS:
		"Demasiados intentos. Espera un momento y vuelve a intentarlo.",
	INTERNAL_ERROR:
		"Ocurrió un error inesperado. Inténtalo de nuevo más tarde.",
	VALIDATION_FAILED: "Revisa los datos: hay campos con valores no válidos.",
	MAIL_DISABLED: "Esta instancia no tiene configurado el envío de correos.",
	MAIL_SEND_ERROR:
		"No pudimos enviar el correo. Inténtalo de nuevo más tarde.",
	INVALID_CREDENTIALS: "El email o la contraseña no son correctos.",
	INVALID_PASSWORD_LINK: "Este enlace ya no sirve. Pide otro.",
	INVALID_REFRESH_TOKEN: "Tu sesión expiró. Vuelve a iniciar sesión.",
	REFRESH_TOKEN_ALREADY_ROTATED:
		"Tu sesión se renovó en otra pestaña. Inténtalo de nuevo.",
	OAUTH_INTERACTION_NOT_FOUND:
		"La solicitud de conexión venció o no es válida. Empieza de nuevo desde la app.",
	OAUTH_CONNECTION_NOT_FOUND: "Esa app ya no está conectada.",
	SESSION_NOT_FOUND: "Esa sesión ya se cerró.",
	CURRENT_PASSWORD_INCORRECT: "La contraseña actual no es correcta.",
	USER_NOT_FOUND: "El usuario no existe.",
	EMAIL_ALREADY_IN_USE:
		"Ya hay un usuario con ese email. Puede estar desactivado.",
	USER_EMAIL_CHANGED:
		"El email de la cuenta cambió mientras se enviaba el enlace. Inténtalo de nuevo.",
	LAST_ADMIN: "La instancia no puede quedar sin un administrador activo.",
	CONTACT_NOT_FOUND: "El contacto no existe o está desactivado.",
	CONTACT_EMAIL_ALREADY_IN_USE:
		"Ya tienes otro contacto con ese email. Puede estar desactivado.",
	CONTACT_WITHOUT_EMAIL: "El contacto no tiene un correo asignado.",
	CONTACT_STILL_ACTIVE:
		"El contacto está activo. Desactívalo antes de eliminarlo.",
	CONTACT_IN_USE:
		"El contacto sigue en algún mes, así que no se puede eliminar.",
	DEBT_NOT_FOUND: "No hay nada que mostrar de esa persona o ese mes.",
	PERIOD_NOT_FOUND: "El mes no existe.",
	PERIOD_ALREADY_EXISTS: "Ese mes ya existe.",
	PERIOD_CLOSED: "El mes está cerrado. Ábrelo para poder cambiarlo.",
	INVALID_PERIOD: "El mes está fuera del rango permitido.",
	SECTION_NOT_FOUND: "La sección no existe.",
	SECTION_CODE_ALREADY_IN_USE:
		"Este mes ya tiene una sección conectada con esa.",
	SECTION_NOT_EMPTY:
		"La sección tiene asientos. Confirma si quieres eliminarla con ellos.",
	SECTION_ORDER_OUTDATED:
		"Las secciones del mes cambiaron. Revisa el orden y vuelve a moverlas.",
	INVALID_SHARE: "La parte no es válida para ese tipo de reparto.",
	SUMMARY_OUT_OF_RANGE:
		"Un total del resumen del mes está fuera del rango permitido.",
	SUMMARY_CHANGED:
		"El resumen cambió. Revisa cómo quedó e inténtalo de nuevo.",
	SUMMARY_ALREADY_PAID: "Ese resumen ya está pagado.",
	SUMMARY_VERSION_NOT_FOUND: "Esa versión del resumen ya no existe.",
	PAYMENT_NOT_LATEST: "Solo se puede deshacer el último pago.",
	PAYMENT_NOT_FOUND: "Ese pago ya no existe.",
	TRANSACTION_NOT_FOUND: "El asiento ya no existe.",
	TRANSACTION_ITEM_NOT_FOUND: "El ítem ya no existe.",
	TRANSACTION_AMOUNT_FROM_ITEMS:
		"El monto de un asiento con ítems es la suma de sus ítems.",
	TRANSACTION_HAS_OWN_AMOUNT:
		"Un asiento con monto propio no puede tener ítems. Déjalo en $0 para agregarlos.",
	TRANSACTION_AMOUNT_OUT_OF_RANGE:
		"La suma de los ítems está fuera del rango permitido.",
	TRANSACTION_SHARE_OUT_OF_RANGE:
		"La suma de las partes de los ítems está fuera del rango permitido.",
	INSTALLMENT_ALREADY_SET:
		"El asiento ya está en cuotas, y las cuotas no se cambian una vez puestas.",
	TRANSACTION_ALREADY_IN_SERIES:
		"El asiento se repite cada mes y no se puede pasar a cuotas.",
	TRANSACTION_ORDER_OUTDATED:
		"Los asientos de la sección cambiaron. Revisa el orden y vuelve a moverlos."
};

export function errorMessage(error: unknown, fallback: string): string {
	if (error instanceof HttpErrorResponse && error.status === 0) {
		return NETWORK_ERROR_MESSAGE;
	}
	const body = apiErrorBody(error);
	if (!body) {
		return fallback;
	}
	return ERROR_MESSAGES[body.code] ?? body.message;
}
