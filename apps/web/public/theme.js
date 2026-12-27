try {
	if (localStorage.getItem("arqueo-theme") === "arqueo-noche") {
		document.documentElement.dataset.theme = "arqueo-noche";
		document
			.querySelector('meta[name="theme-color"]')
			.setAttribute("content", "#141413");
	}
} catch {}
