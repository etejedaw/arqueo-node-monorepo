import {
	type DevicePattern,
	type SessionDevice,
	type SystemPattern
} from "./session-device.model";

const SYSTEMS: readonly SystemPattern[] = [
	{ pattern: /iPad/, name: "iPad", icon: "tablet_mac" },
	{ pattern: /iPhone|iPod/, name: "iPhone", icon: "phone_iphone" },
	{ pattern: /Android/, name: "Android", icon: "phone_android" },
	{ pattern: /Windows/, name: "Windows", icon: "desktop_windows" },
	{ pattern: /CrOS/, name: "ChromeOS", icon: "laptop_chromebook" },
	{ pattern: /Macintosh/, name: "Mac", icon: "laptop_mac" },
	{ pattern: /Linux/, name: "Linux", icon: "computer" }
];

const BROWSERS: readonly DevicePattern[] = [
	{ pattern: /Edg(?:e|A|iOS)?\//, name: "Edge" },
	{ pattern: /OPR\//, name: "Opera" },
	{ pattern: /SamsungBrowser\//, name: "Samsung Internet" },
	{ pattern: /Firefox\/|FxiOS\//, name: "Firefox" },
	{ pattern: /Chrome\/|CriOS\//, name: "Chrome" },
	{ pattern: /Safari\//, name: "Safari" }
];

export function describeDevice(userAgent: string | null): SessionDevice {
	const agent = userAgent ?? "";
	const system = SYSTEMS.find(({ pattern }) => pattern.test(agent));
	const browser = BROWSERS.find(({ pattern }) => pattern.test(agent));
	const icon = system?.icon ?? "devices";

	if (system && browser) {
		return { name: `${browser.name} en ${system.name}`, icon };
	}
	return {
		name: browser?.name ?? system?.name ?? "Dispositivo desconocido",
		icon
	};
}
