import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { environment } from "../../../environments/environment";
import { SiteFooter } from "./site-footer";

describe("SiteFooter", () => {
	it("links to the page of the project and to its author", async () => {
		await render(SiteFooter);

		expect(
			screen.getByRole("link", { name: /arqueo\.web/ })
		).toHaveAttribute("href", environment.projectSiteUrl);
		expect(
			screen.getByRole("link", { name: /Esteban Tejeda/ })
		).toHaveAttribute("href", "https://www.etejeda.dev/");
	});
});
