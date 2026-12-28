import { shareText } from "./share-text";

const TEXT = "Resumen de diciembre 2026";

describe("shareText", () => {
	const writeText = vi.fn<(text: string) => Promise<void>>();

	beforeEach(() => {
		writeText.mockReset().mockResolvedValue();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function stubNavigator(extra: object = {}) {
		vi.stubGlobal("navigator", { clipboard: { writeText }, ...extra });
	}

	it("opens the system share menu with plain text", async () => {
		const share = vi.fn().mockResolvedValue(undefined);
		stubNavigator({ share, canShare: () => true });

		await expect(shareText(TEXT)).resolves.toBe("shared");
		expect(share).toHaveBeenCalledExactlyOnceWith({ text: TEXT });
		expect(writeText).not.toHaveBeenCalled();
	});

	it("shares when the browser cannot tell what it accepts", async () => {
		const share = vi.fn().mockResolvedValue(undefined);
		stubNavigator({ share });

		await expect(shareText(TEXT)).resolves.toBe("shared");
	});

	it("copies the text when the browser cannot share", async () => {
		stubNavigator();

		await expect(shareText(TEXT)).resolves.toBe("copied");
		expect(writeText).toHaveBeenCalledExactlyOnceWith(TEXT);
	});

	it("copies the text when the browser refuses to share it", async () => {
		const share = vi.fn();
		stubNavigator({ share, canShare: () => false });

		await expect(shareText(TEXT)).resolves.toBe("copied");
		expect(share).not.toHaveBeenCalled();
	});

	it("tells a cancellation apart from a failure", async () => {
		const share = vi
			.fn()
			.mockRejectedValueOnce(new DOMException("closed", "AbortError"))
			.mockRejectedValueOnce(
				new DOMException("denied", "NotAllowedError")
			);
		stubNavigator({ share });

		await expect(shareText(TEXT)).resolves.toBe("cancelled");
		await expect(shareText(TEXT)).rejects.toThrow("denied");
		expect(writeText).not.toHaveBeenCalled();
	});

	it("fails when the text cannot be copied either", async () => {
		writeText.mockRejectedValue(
			new DOMException("denied", "NotAllowedError")
		);
		stubNavigator();

		await expect(shareText(TEXT)).rejects.toThrow("denied");
	});
});
