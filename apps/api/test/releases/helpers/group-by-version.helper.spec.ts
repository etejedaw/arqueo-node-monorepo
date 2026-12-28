import { groupByVersion } from "../../../src/releases/helpers/group-by-version.helper";
import { release } from "../../helpers/releases.helper";

describe("groupByVersion", () => {
	it("puts every entry in the version that closes it, newest first", () => {
		const first = release({ date: "2026-12-01", title: "first" });
		const launch = release({ date: "2026-12-02", version: "1.0.0" });
		const second = release({ date: "2026-12-05", title: "second" });
		const third = release({ date: "2026-12-06", title: "third" });
		const nextLaunch = release({
			date: "2026-12-06",
			order: 2,
			version: "1.1.0"
		});

		expect(
			groupByVersion([third, first, nextLaunch, launch, second])
		).toEqual([
			{ version: "1.1.0", releases: [nextLaunch, third, second] },
			{ version: "1.0.0", releases: [launch, first] }
		]);
	});

	it("leaves out the entries that no version has closed yet", () => {
		const launch = release({ date: "2026-12-02", version: "1.0.0" });
		const upcoming = release({ date: "2026-12-03" });

		expect(groupByVersion([launch, upcoming])).toEqual([
			{ version: "1.0.0", releases: [launch] }
		]);
	});

	it("returns nothing when there is no version", () => {
		expect(groupByVersion([release()])).toEqual([]);
	});
});
