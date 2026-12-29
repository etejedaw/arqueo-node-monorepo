import { TestEnvironment } from "jest-environment-node";

const FETCH_DISPATCHERS = [
	Symbol.for("undici.globalDispatcher.1"),
	Symbol.for("undici.globalDispatcher.2")
];

export default class E2eEnvironment extends TestEnvironment {
	async setup(): Promise<void> {
		await super.setup();
		await fetch("data:,");

		for (const dispatcher of FETCH_DISPATCHERS)
			Reflect.set(
				this.global,
				dispatcher,
				Reflect.get(globalThis, dispatcher)
			);
	}
}
