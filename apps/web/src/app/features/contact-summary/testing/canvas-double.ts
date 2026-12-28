import { vi } from "vitest";

export function stubCanvas() {
	const writtenTexts: string[] = [];
	const context = {
		scale: vi.fn(),
		beginPath: vi.fn(),
		roundRect: vi.fn(),
		fill: vi.fn(),
		measureText: (text: string) => ({ width: text.length * 8 }),
		fillText: (text: string) => writtenTexts.push(text)
	};
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
		context as unknown as RenderingContext
	);
	vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(done =>
		done(new Blob(["png"], { type: "image/png" }))
	);
	Object.defineProperty(document, "fonts", {
		configurable: true,
		value: { load: () => Promise.resolve([]) }
	});
	return { writtenTexts };
}

export function restoreCanvas() {
	vi.restoreAllMocks();
	Reflect.deleteProperty(document, "fonts");
}
