import type { BrandedEmail } from "../../mail/interfaces/branded-email.interface";
import type { PasswordLinkDraft } from "../interfaces/password-link-draft.interface";
import type { PasswordLinkTexts } from "../interfaces/password-link-texts.interface";
import { RECOVER_PASSWORD_PATH } from "../password-links.constants";
import type { PasswordLinkKind } from "../types/password-link-kind.type";

const TEXTS: Readonly<Record<PasswordLinkKind, PasswordLinkTexts>> = {
	recovery: {
		subject: "Recupera tu contraseña de Arqueo",
		heading: "Elige una contraseña nueva",
		reason: "Recibimos una solicitud para recuperar la contraseña de tu cuenta. Con este enlace puedes elegir una nueva.",
		footnote:
			"Si no lo pediste, ignora este correo: tu contraseña sigue siendo la misma."
	},
	reset: {
		subject: "Elige tu contraseña nueva de Arqueo",
		heading: "Tu contraseña se reseteó",
		reason: "Quien administra Arqueo reseteó la contraseña de tu cuenta: la anterior ya no sirve y se cerraron tus sesiones. Con este enlace puedes elegir una nueva.",
		footnote:
			"Si no sabes por qué te llegó este correo, pregúntale a quien administra Arqueo."
	}
};

export function composePasswordLinkEmail(
	{ kind, token, expiresInHours }: PasswordLinkDraft,
	userName: string,
	webOrigin: string
): BrandedEmail {
	const { subject, heading, reason, footnote } = TEXTS[kind];
	const lifetime =
		expiresInHours === 1 ? "1 hora" : `${expiresInHours} horas`;

	return {
		subject,
		preheader: `El enlace vence en ${lifetime} y sirve una sola vez.`,
		eyebrow: "Tu cuenta",
		heading,
		paragraphs: [`Hola, ${userName}:`, reason],
		action: {
			label: "Elegir contraseña",
			url: `${webOrigin}${RECOVER_PASSWORD_PATH}#token=${token}`
		},
		notes: [
			`Vence en ${lifetime} y sirve una sola vez.`,
			"Al guardar la contraseña nueva se cierran todas tus sesiones y se desconectan tus apps.",
			"No le reenvíes este correo a nadie: con el enlace se puede entrar a tu cuenta."
		],
		footnote
	};
}
