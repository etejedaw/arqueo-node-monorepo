import { describeDevice } from "./session-device";

const WEBKIT = "AppleWebKit/537.36 (KHTML, like Gecko)";

describe("describeDevice", () => {
	it.each([
		[
			`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Chrome/140.0.0.0 Safari/537.36`,
			"Chrome en Mac",
			"laptop_mac"
		],
		[
			`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0`,
			"Edge en Windows",
			"desktop_windows"
		],
		[
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
			"Safari en iPhone",
			"phone_iphone"
		],
		[
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1",
			"Chrome en iPhone",
			"phone_iphone"
		],
		[
			`Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} Chrome/140.0.0.0 Mobile Safari/537.36`,
			"Chrome en Android",
			"phone_android"
		],
		[
			"Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
			"Firefox en Linux",
			"computer"
		],
		["curl/8.7.1", "Dispositivo desconocido", "devices"],
		[null, "Dispositivo desconocido", "devices"]
	])("describes %s", (userAgent, name, icon) => {
		expect(describeDevice(userAgent)).toEqual({ name, icon });
	});
});
