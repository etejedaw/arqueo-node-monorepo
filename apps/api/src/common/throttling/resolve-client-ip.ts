import { BlockList, isIP, isIPv4 } from "node:net";

import type { Request } from "express";

import { CLOUDFLARE_IP_RANGES } from "./cloudflare-ip-ranges.constants";

const UNKNOWN_IP = "unknown";
const REAL_IP_HEADER = "x-real-ip";
const CLOUDFLARE_CLIENT_IP_HEADER = "cf-connecting-ip";
const IPV4_MAPPED_PREFIX = "::ffff:";
const TRUST_PROXY_SETTING = "trust proxy";

const cloudflareBlockList = buildCloudflareBlockList();

export function resolveClientIp(request: Request): string {
	const peer = resolvePeerIp(request);
	if (!peer) return UNKNOWN_IP;
	if (!isCloudflareIp(peer)) return peer;

	return readHeaderIp(request, CLOUDFLARE_CLIENT_IP_HEADER) ?? peer;
}

function buildCloudflareBlockList(): BlockList {
	const blockList = new BlockList();
	for (const type of ["ipv4", "ipv6"] as const) {
		for (const range of CLOUDFLARE_IP_RANGES[type]) {
			const [network, prefix] = range.split("/");
			blockList.addSubnet(network, Number(prefix), type);
		}
	}
	return blockList;
}

function resolvePeerIp(request: Request): string | undefined {
	const realIp = trustsProxy(request)
		? readHeaderIp(request, REAL_IP_HEADER)
		: undefined;

	return realIp ?? (request.ip ? unmapIpv4(request.ip) : undefined);
}

function trustsProxy(request: Request): boolean {
	return Boolean(request.app.get(TRUST_PROXY_SETTING));
}

function readHeaderIp(
	request: Request,
	headerName: string
): string | undefined {
	const value = request.headers[headerName];
	const candidate = (Array.isArray(value) ? value[0] : value)?.trim();

	return candidate && isIP(candidate) !== 0
		? unmapIpv4(candidate)
		: undefined;
}

function unmapIpv4(address: string): string {
	const ipv4 = address.slice(IPV4_MAPPED_PREFIX.length);

	return address.toLowerCase().startsWith(IPV4_MAPPED_PREFIX) && isIPv4(ipv4)
		? ipv4
		: address;
}

function isCloudflareIp(address: string): boolean {
	const version = isIP(address);

	return (
		version !== 0 &&
		cloudflareBlockList.check(address, version === 4 ? "ipv4" : "ipv6")
	);
}
