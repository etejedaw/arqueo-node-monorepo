const errorCodesByResponse = new WeakMap<object, string>();

export function rememberErrorCode(response: object, code: string): void {
	errorCodesByResponse.set(response, code);
}

export function errorCodeOf(response: object): string | undefined {
	return errorCodesByResponse.get(response);
}
