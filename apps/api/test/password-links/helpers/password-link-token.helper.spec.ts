import {
	generatePasswordLinkToken,
	hashPasswordLinkToken
} from "../../../src/password-links/helpers/password-link-token.helper";

describe("password link token", () => {
	it("has 32 random bytes and fits in a url without encoding", () => {
		const token = generatePasswordLinkToken();

		expect(Buffer.from(token, "base64url")).toHaveLength(32);
		expect(encodeURIComponent(token)).toBe(token);
		expect(generatePasswordLinkToken()).not.toBe(token);
	});

	it("is hashed always the same way, without the token in the hash", () => {
		expect(hashPasswordLinkToken("token")).toBe(
			hashPasswordLinkToken("token")
		);
		expect(hashPasswordLinkToken("token")).toMatch(/^[0-9a-f]{64}$/);
	});
});
