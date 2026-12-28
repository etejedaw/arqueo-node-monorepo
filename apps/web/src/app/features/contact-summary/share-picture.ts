export type ShareOutcome = "shared" | "downloaded" | "cancelled";

const DOWNLOAD_START_MS = 1000;

export async function sharePicture(
	picture: Blob,
	fileName: string
): Promise<ShareOutcome> {
	const data: ShareData = {
		files: [new File([picture], fileName, { type: picture.type })]
	};
	if (!canShare(data)) {
		download(picture, fileName);
		return "downloaded";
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
	return (
		"share" in navigator &&
		"canShare" in navigator &&
		navigator.canShare(data)
	);
}

function isCancellation(error: unknown): boolean {
	return error instanceof DOMException && error.name === "AbortError";
}

function download(picture: Blob, fileName: string) {
	const link = document.createElement("a");
	link.href = URL.createObjectURL(picture);
	link.download = fileName;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), DOWNLOAD_START_MS);
}
