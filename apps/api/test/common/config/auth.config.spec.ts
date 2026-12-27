import authConfig, {
	sessionsConfig
} from "../../../src/common/config/auth.config";

const DEFAULT_ACCESS_SECRET = "arqueo-dev-access-secret";
const MS_PER_DAY = 86_400_000;
const PROD_SECRET = "a-private-production-secret-of-32";

describe("authConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("falls back to the development secret and a fifteen minutes access token", () => {
		expect(authConfig()).toEqual({
			secret: DEFAULT_ACCESS_SECRET,
			signOptions: { expiresIn: "15m" }
		});
	});

	it("takes the secret and the expiration from the environment", () => {
		process.env.JWT_ACCESS_SECRET = "a real secret";
		process.env.JWT_ACCESS_EXPIRES_IN = "2h";

		expect(authConfig()).toEqual({
			secret: "a real secret",
			signOptions: { expiresIn: "2h" }
		});
	});

	it("accepts an expiration in plain seconds", () => {
		process.env.JWT_ACCESS_EXPIRES_IN = "900";

		expect(authConfig().signOptions?.expiresIn).toBe("900");
	});

	it("throws when the expiration is not a duration", () => {
		process.env.JWT_ACCESS_EXPIRES_IN = "quince minutos";

		expect(() => authConfig()).toThrow("Invalid auth env config");
	});

	it("throws when the expiration has an unknown unit", () => {
		process.env.JWT_ACCESS_EXPIRES_IN = "15months";

		expect(() => authConfig()).toThrow("Invalid auth env config");
	});

	it("falls back to the development secret in test", () => {
		process.env.NODE_ENV = "test";

		expect(authConfig().secret).toBe(DEFAULT_ACCESS_SECRET);
	});

	it("takes a private secret in prod", () => {
		process.env.NODE_ENV = "prod";
		process.env.JWT_ACCESS_SECRET = PROD_SECRET;

		expect(authConfig().secret).toBe(PROD_SECRET);
	});

	it("takes a secret of exactly 32 characters in prod", () => {
		process.env.NODE_ENV = "prod";
		process.env.JWT_ACCESS_SECRET = "s".repeat(32);

		expect(authConfig().secret).toBe("s".repeat(32));
	});

	it.each([
		["one character short", "s".repeat(31)],
		["a short phrase", "a real secret"]
	])("throws in prod when the secret is %s", (_, secret) => {
		process.env.NODE_ENV = "prod";
		process.env.JWT_ACCESS_SECRET = secret;

		expect(() => authConfig()).toThrow(
			"JWT_ACCESS_SECRET must be at least 32 characters long when NODE_ENV is prod"
		);
	});

	it.each(["dev", "test"])(
		"takes a secret shorter than 32 characters in %s",
		environment => {
			process.env.NODE_ENV = environment;
			process.env.JWT_ACCESS_SECRET = "a real secret";

			expect(authConfig().secret).toBe("a real secret");
		}
	);

	it("throws in prod when the secret is not defined", () => {
		process.env.NODE_ENV = "prod";

		expect(() => authConfig()).toThrow(
			"JWT_ACCESS_SECRET must be set to a private value when NODE_ENV is prod"
		);
	});

	it("throws in prod when the secret is the default one", () => {
		process.env.NODE_ENV = "prod";
		process.env.JWT_ACCESS_SECRET = DEFAULT_ACCESS_SECRET;

		expect(() => authConfig()).toThrow(
			"JWT_ACCESS_SECRET must be set to a private value when NODE_ENV is prod"
		);
	});

	it("throws when the secret is defined but empty", () => {
		process.env.JWT_ACCESS_SECRET = "";

		expect(() => authConfig()).toThrow("Invalid auth env config");
	});
});

describe("sessionsConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("falls back to a seven days refresh token and a thirty days session", () => {
		expect(sessionsConfig()).toEqual({
			refreshTokenLifetimeMs: 7 * MS_PER_DAY,
			sessionMaxLifetimeMs: 30 * MS_PER_DAY
		});
	});

	it("takes the refresh token lifetime and the maximum session lifetime in days from the environment", () => {
		process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = "14";
		process.env.REFRESH_TOKEN_SESSION_MAX_DAYS = "90";

		expect(sessionsConfig()).toEqual({
			refreshTokenLifetimeMs: 14 * MS_PER_DAY,
			sessionMaxLifetimeMs: 90 * MS_PER_DAY
		});
	});

	it("takes a maximum session lifetime equal to the refresh token lifetime", () => {
		process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = "30";
		process.env.REFRESH_TOKEN_SESSION_MAX_DAYS = "30";

		expect(sessionsConfig().sessionMaxLifetimeMs).toBe(30 * MS_PER_DAY);
	});

	it.each(["0", "-1", "1.5", "siete", "7d", ""])(
		"throws when the refresh token lifetime is %p",
		days => {
			process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = days;

			expect(() => sessionsConfig()).toThrow(
				"Invalid sessions env config"
			);
		}
	);

	it.each(["0", "-1", "1.5", "treinta", "30d", ""])(
		"throws when the maximum session lifetime is %p",
		days => {
			process.env.REFRESH_TOKEN_SESSION_MAX_DAYS = days;

			expect(() => sessionsConfig()).toThrow(
				"Invalid sessions env config"
			);
		}
	);

	it("throws when the maximum session lifetime is shorter than the refresh token lifetime", () => {
		process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = "7";
		process.env.REFRESH_TOKEN_SESSION_MAX_DAYS = "6";

		expect(() => sessionsConfig()).toThrow(
			"REFRESH_TOKEN_SESSION_MAX_DAYS must not be less than REFRESH_TOKEN_EXPIRES_IN_DAYS"
		);
	});

	it("throws when the default maximum session lifetime is shorter than a longer refresh token lifetime", () => {
		process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = "31";

		expect(() => sessionsConfig()).toThrow(
			"REFRESH_TOKEN_SESSION_MAX_DAYS must not be less than REFRESH_TOKEN_EXPIRES_IN_DAYS"
		);
	});
});
