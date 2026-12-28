export function clientHostOf(clientId: string): string | null {
	return URL.canParse(clientId) ? new URL(clientId).host : null;
}
