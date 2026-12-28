import { sharePicture } from "./share-picture";

const PICTURE = new Blob(["png"], { type: "image/png" });
const FILE_NAME = "resumen-diciembre-2026.png";

describe("sharePicture", () => {
	const downloads: string[] = [];

	beforeEach(() => {
		downloads.length = 0;
		vi.useFakeTimers();
		vi.stubGlobal(
			"URL",
			Object.assign(Object.create(URL), {
				createObjectURL: () => "blob:summary",
				revokeObjectURL: vi.fn()
			})
		);
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
			function (this: HTMLAnchorElement) {
				downloads.push(this.download);
			}
		);
	});

	afterEach(() => {
		vi.runAllTimers();
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("opens the system share menu with the image as a file", async () => {
		const share = vi
			.fn<(data: ShareData) => Promise<void>>()
			.mockResolvedValue();
		vi.stubGlobal("navigator", { share, canShare: () => true });

		await expect(sharePicture(PICTURE, FILE_NAME)).resolves.toBe("shared");
		const [file] = share.mock.calls[0][0].files ?? [];
		expect(file).toMatchObject({ name: FILE_NAME, type: "image/png" });
		expect(downloads).toEqual([]);
	});

	it.each([
		["cannot share", {}],
		["cannot share files", { share: vi.fn(), canShare: () => false }]
	])("downloads the image when the browser %s", async (_case, navigator) => {
		vi.stubGlobal("navigator", navigator);

		await expect(sharePicture(PICTURE, FILE_NAME)).resolves.toBe(
			"downloaded"
		);
		expect(downloads).toEqual([FILE_NAME]);
	});

	it("tells a cancellation apart from a failure", async () => {
		const share = vi
			.fn()
			.mockRejectedValueOnce(new DOMException("closed", "AbortError"))
			.mockRejectedValueOnce(
				new DOMException("denied", "NotAllowedError")
			);
		vi.stubGlobal("navigator", { share, canShare: () => true });

		await expect(sharePicture(PICTURE, FILE_NAME)).resolves.toBe(
			"cancelled"
		);
		await expect(sharePicture(PICTURE, FILE_NAME)).rejects.toThrow(
			"denied"
		);
	});
});
