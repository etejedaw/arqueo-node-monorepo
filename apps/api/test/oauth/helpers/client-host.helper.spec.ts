import { clientHostOf } from "../../../src/oauth/helpers/client-host.helper";

describe("clientHostOf", () => {
	it.each([
		["https://assistant.test/client.json", "assistant.test"],
		["https://assistant.test:8443/client.json", "assistant.test:8443"],
		["not-a-url", null]
	])("of %s is %s", (clientId, expected) => {
		expect(clientHostOf(clientId)).toBe(expected);
	});
});
