import type { Request } from "express";

import { resolveClientIp } from "../../../src/common/throttling/resolve-client-ip";

const SOCKET_IP = "172.18.0.4";
const DIRECT_CLIENT_IP = "198.51.100.7";
const DIRECT_CLIENT_IPV6 = "2001:db8:1234::7";
const CLOUDFLARE_EDGE_IPV4 = "172.70.10.20";
const CLOUDFLARE_EDGE_IPV6 = "2606:4700:10::1";
const VISITOR_IP = "203.0.113.9";
const VISITOR_IPV6 = "2001:db8::1";

const INVALID_HEADER_VALUES = [
	"",
	"   ",
	"not-an-ip",
	"<script>alert(1)</script>",
	"999.999.999.999",
	"203.0.113.9, 198.51.100.1",
	"203.0.113.9:443",
	"😀",
	"1".repeat(5000)
];

const BEHIND_ONE_PROXY = 1;
const WITHOUT_PROXY = 0;

function requestWith(
	headers: Record<string, string | string[]>,
	ip?: string,
	trustProxy = BEHIND_ONE_PROXY
): Request {
	const app = { get: (setting: string) => settings[setting] };
	const settings: Record<string, unknown> = { "trust proxy": trustProxy };

	return { headers, ip, app } as unknown as Request;
}

describe("resolveClientIp", () => {
	it("ignores X-Real-IP when the app trusts no proxy, so nobody reaching it directly can fake the address", () => {
		expect(
			resolveClientIp(
				requestWith(
					{ "x-real-ip": DIRECT_CLIENT_IP },
					SOCKET_IP,
					WITHOUT_PROXY
				)
			)
		).toBe(SOCKET_IP);
	});

	it("still uses CF-Connecting-IP without a proxy when the socket address is a Cloudflare edge", () => {
		expect(
			resolveClientIp(
				requestWith(
					{
						"x-real-ip": DIRECT_CLIENT_IP,
						"cf-connecting-ip": VISITOR_IP
					},
					CLOUDFLARE_EDGE_IPV4,
					WITHOUT_PROXY
				)
			)
		).toBe(VISITOR_IP);
	});

	it("uses the socket address when no proxy header arrives", () => {
		expect(resolveClientIp(requestWith({}, SOCKET_IP))).toBe(SOCKET_IP);
	});

	it("unmaps an IPv4-mapped IPv6 socket address", () => {
		expect(resolveClientIp(requestWith({}, `::ffff:${SOCKET_IP}`))).toBe(
			SOCKET_IP
		);
		expect(resolveClientIp(requestWith({}, `::FFFF:${SOCKET_IP}`))).toBe(
			SOCKET_IP
		);
	});

	it("prefers X-Real-IP over the socket address, for IPv4 and IPv6", () => {
		expect(
			resolveClientIp(
				requestWith({ "x-real-ip": DIRECT_CLIENT_IP }, SOCKET_IP)
			)
		).toBe(DIRECT_CLIENT_IP);
		expect(
			resolveClientIp(
				requestWith({ "x-real-ip": DIRECT_CLIENT_IPV6 }, SOCKET_IP)
			)
		).toBe(DIRECT_CLIENT_IPV6);
	});

	it("unmaps an IPv4-mapped X-Real-IP", () => {
		expect(
			resolveClientIp(
				requestWith(
					{ "x-real-ip": `::ffff:${DIRECT_CLIENT_IP}` },
					SOCKET_IP
				)
			)
		).toBe(DIRECT_CLIENT_IP);
	});

	it("ignores CF-Connecting-IP when the peer is not Cloudflare", () => {
		expect(
			resolveClientIp(
				requestWith(
					{
						"x-real-ip": DIRECT_CLIENT_IP,
						"cf-connecting-ip": VISITOR_IP
					},
					SOCKET_IP
				)
			)
		).toBe(DIRECT_CLIENT_IP);
		expect(
			resolveClientIp(
				requestWith({ "cf-connecting-ip": VISITOR_IP }, SOCKET_IP)
			)
		).toBe(SOCKET_IP);
	});

	it.each([
		["an IPv4 edge", CLOUDFLARE_EDGE_IPV4],
		["an IPv6 edge", CLOUDFLARE_EDGE_IPV6],
		["an IPv4-mapped edge", `::ffff:${CLOUDFLARE_EDGE_IPV4}`]
	])("uses CF-Connecting-IP when the peer is %s", (_, edge) => {
		expect(
			resolveClientIp(
				requestWith(
					{ "x-real-ip": edge, "cf-connecting-ip": VISITOR_IP },
					SOCKET_IP
				)
			)
		).toBe(VISITOR_IP);
	});

	it("uses CF-Connecting-IP when the socket address is a Cloudflare edge and there is no X-Real-IP", () => {
		expect(
			resolveClientIp(
				requestWith(
					{ "cf-connecting-ip": VISITOR_IPV6 },
					CLOUDFLARE_EDGE_IPV4
				)
			)
		).toBe(VISITOR_IPV6);
	});

	it("unmaps an IPv4-mapped CF-Connecting-IP", () => {
		expect(
			resolveClientIp(
				requestWith(
					{
						"x-real-ip": CLOUDFLARE_EDGE_IPV4,
						"cf-connecting-ip": `::ffff:${VISITOR_IP}`
					},
					SOCKET_IP
				)
			)
		).toBe(VISITOR_IP);
	});

	it("trims the header values and takes the first of a repeated header", () => {
		expect(
			resolveClientIp(
				requestWith(
					{
						"x-real-ip": [
							` ${CLOUDFLARE_EDGE_IPV4} `,
							DIRECT_CLIENT_IP
						],
						"cf-connecting-ip": [`  ${VISITOR_IP} `, "198.51.100.1"]
					},
					SOCKET_IP
				)
			)
		).toBe(VISITOR_IP);
	});

	it("keeps the Cloudflare edge when CF-Connecting-IP is missing", () => {
		expect(
			resolveClientIp(
				requestWith({ "x-real-ip": CLOUDFLARE_EDGE_IPV4 }, SOCKET_IP)
			)
		).toBe(CLOUDFLARE_EDGE_IPV4);
	});

	it.each(INVALID_HEADER_VALUES)(
		"keeps the Cloudflare edge when CF-Connecting-IP is %j",
		value => {
			expect(
				resolveClientIp(
					requestWith(
						{
							"x-real-ip": CLOUDFLARE_EDGE_IPV4,
							"cf-connecting-ip": value
						},
						SOCKET_IP
					)
				)
			).toBe(CLOUDFLARE_EDGE_IPV4);
		}
	);

	it.each(INVALID_HEADER_VALUES)(
		"falls back to the socket address when X-Real-IP is %j",
		value => {
			expect(
				resolveClientIp(
					requestWith(
						{ "x-real-ip": value, "cf-connecting-ip": VISITOR_IP },
						SOCKET_IP
					)
				)
			).toBe(SOCKET_IP);
		}
	);

	it.each([
		"173.245.48.0",
		"173.245.63.255",
		"131.0.75.255",
		"2400:cb00::",
		"2a06:98c7:ffff::1",
		"2c0f:f248:ffff::1"
	])("treats %s, on the edge of a Cloudflare range, as Cloudflare", edge => {
		expect(
			resolveClientIp(
				requestWith(
					{ "x-real-ip": edge, "cf-connecting-ip": VISITOR_IP },
					SOCKET_IP
				)
			)
		).toBe(VISITOR_IP);
	});

	it.each([
		"173.245.47.255",
		"173.245.64.0",
		"172.63.255.255",
		"172.72.0.0",
		"2606:4701::1",
		"2a06:98c8::1"
	])(
		"does not treat %s, next to a Cloudflare range, as Cloudflare",
		outsider => {
			expect(
				resolveClientIp(
					requestWith(
						{
							"x-real-ip": outsider,
							"cf-connecting-ip": VISITOR_IP
						},
						SOCKET_IP
					)
				)
			).toBe(outsider);
		}
	);

	it("answers a stable placeholder when there is no address at all", () => {
		expect(resolveClientIp(requestWith({}))).toBe("unknown");
	});
});
