import type { BrandedEmail } from "../../src/mail/interfaces/branded-email.interface";

export const EMAIL: BrandedEmail = {
	subject: "Restablece tu contraseña",
	preheader: "El enlace vence en 30 minutos.",
	eyebrow: "Tu cuenta",
	heading: "Elige una contraseña nueva",
	paragraphs: ["Hola, Camila:", "Recibimos una solicitud para tu cuenta."],
	action: {
		label: "Elegir contraseña",
		url: "https://arqueo.test/reset?token=abc&lang=es"
	},
	notes: ["Vence en 30 minutos.", "Sirve una sola vez."],
	footnote: "Si no lo pediste, ignora este correo."
};
