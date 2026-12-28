import "@testing-library/jest-dom/vitest";

import { render, screen } from "@testing-library/angular";

import { SiteFooter } from "./site-footer";

describe("SiteFooter", () => {
	it("links to the page of the project and to its author", async () => {
		await render(SiteFooter);

		expect(
			screen.getByRole("link", { name: /arqueo\.web/ })
		).toHaveAttribute("href", "https://arqueo.web.etejeda.dev/");
		expect(
			screen.getByRole("link", { name: /Esteban Tejeda/ })
		).toHaveAttribute("href", "https://www.etejeda.dev/");
	});
});
