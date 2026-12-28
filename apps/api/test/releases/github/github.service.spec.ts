import { GithubRequestError } from "../../../src/releases/github/github.errors";
import { GithubService } from "../../../src/releases/github/github.service";

describe("GithubService", () => {
	const service = new GithubService();
	let fetchMock: jest.SpiedFunction<typeof fetch>;

	beforeEach(() => {
		fetchMock = jest.spyOn(globalThis, "fetch");
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("returns the version of the latest release without its prefix", async () => {
		fetchMock.mockResolvedValue(Response.json({ tag_name: "v1.2.0" }));

		await expect(service.findLatestVersion()).resolves.toBe("1.2.0");
		expect(fetchMock).toHaveBeenCalledWith(
			"https://api.github.com/repos/etejedaw/arqueo-node-monorepo/releases/latest",
			expect.anything()
		);
	});

	it.each([{}, { tag_name: null }, { tag_name: "nightly" }])(
		"rejects a response like %j",
		async body => {
			fetchMock.mockResolvedValue(Response.json(body));

			await expect(service.findLatestVersion()).rejects.toThrow(
				GithubRequestError
			);
		}
	);

	it("fails when GitHub answers an error", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 403 }));

		await expect(service.findLatestVersion()).rejects.toThrow(/status 403/);
	});

	it("fails when GitHub cannot be reached", async () => {
		fetchMock.mockRejectedValue(new TypeError("fetch failed"));

		await expect(service.findLatestVersion()).rejects.toThrow(
			GithubRequestError
		);
	});
});
