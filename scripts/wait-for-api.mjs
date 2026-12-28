import { readFile } from "node:fs/promises";
import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

const PROXY_CONFIG = new URL("../apps/web/proxy.conf.json", import.meta.url);
const RETRY_DELAY_MS = 250;

const proxyConfig = JSON.parse(await readFile(PROXY_CONFIG, "utf8"));
const { hostname, port } = new URL(proxyConfig["/api"].target);

console.log(`Waiting for the API on ${hostname}:${port}...`);
while (!(await acceptsConnections())) await sleep(RETRY_DELAY_MS);

function acceptsConnections() {
	return new Promise(resolve => {
		const socket = connect({ host: hostname, port: Number(port) });
		socket.once("connect", () => {
			socket.destroy();
			resolve(true);
		});
		socket.once("error", () => resolve(false));
	});
}
