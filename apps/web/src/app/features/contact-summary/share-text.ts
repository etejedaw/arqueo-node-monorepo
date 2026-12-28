export type ShareOutcome = "shared" | "copied" | "cancelled";

export async function shareText(text: string): Promise<ShareOutcome> {
	const data: ShareData = { text };
	if (!canShare(data)) {
		await navigator.clipboard.writeText(text);
		return "copied";
	}
	try {
		await navigator.share(data);
		return "shared";
	} catch (error) {
		if (isCancellation(error)) {
			return "cancelled";
		}
		throw error;
	}
}

function canShare(data: ShareData): boolean {
	if (!("share" in navigator)) {
		return false;
	}
	return !("canShare" in navigator) || navigator.canShare(data);
}

function isCancellation(error: unknown): boolean {
	return error instanceof DOMException && error.name === "AbortError";
}
