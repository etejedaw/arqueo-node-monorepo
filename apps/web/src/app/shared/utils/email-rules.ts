// an address with a domain that has a dot, like "prici@correo.cl"
const EMAIL_WITH_FULL_DOMAIN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isFullEmail(text: string): boolean {
	return EMAIL_WITH_FULL_DOMAIN.test(text);
}
