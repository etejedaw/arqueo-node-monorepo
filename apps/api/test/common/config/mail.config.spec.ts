import mailConfig from "../../../src/common/config/mail.config";

describe("mailConfig", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = {};
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("points to the Mailpit of docker-compose.yml by default", () => {
		const { from, smtp } = mailConfig();

		expect(from).toBe("Arqueo <arqueo@arqueo.local>");
		expect(smtp).toMatchObject({ host: "localhost", port: 1025 });
		expect(smtp).not.toHaveProperty("auth");
	});

	it("has no mail server by default in production", () => {
		process.env.NODE_ENV = "prod";

		expect(mailConfig().smtp).toBeNull();
	});

	it("has no mail server with an empty SMTP_HOST", () => {
		process.env.SMTP_HOST = "";

		expect(mailConfig().smtp).toBeNull();
	});

	it("uses port 587 without credentials by default in production", () => {
		process.env.NODE_ENV = "prod";
		process.env.SMTP_HOST = "smtp.example.com";
		process.env.MAIL_FROM = "Arqueo <arqueo@example.com>";

		const { from, smtp } = mailConfig();

		expect(from).toBe("Arqueo <arqueo@example.com>");
		expect(smtp).toMatchObject({ host: "smtp.example.com", port: 587 });
		expect(smtp).not.toHaveProperty("auth");
	});

	it("reads the port and the credentials", () => {
		process.env.SMTP_HOST = "smtp.example.com";
		process.env.SMTP_PORT = "465";
		process.env.SMTP_USER = "resend";
		process.env.SMTP_PASSWORD = "secret";
		process.env.MAIL_FROM = "arqueo@example.com";

		expect(mailConfig().smtp).toMatchObject({
			port: 465,
			auth: { user: "resend", pass: "secret" }
		});
	});

	it("requires a sender for a mail server in production", () => {
		process.env.NODE_ENV = "prod";
		process.env.SMTP_HOST = "smtp.example.com";

		expect(() => mailConfig()).toThrow("MAIL_FROM is required");
	});

	it.each(["SMTP_USER", "SMTP_PASSWORD"])("rejects only %s", name => {
		process.env.SMTP_HOST = "smtp.example.com";
		process.env.MAIL_FROM = "arqueo@example.com";
		process.env[name] = "value";

		expect(() => mailConfig()).toThrow("must be set together");
	});

	it.each(["", "0", "65536", "smtp"])("rejects SMTP_PORT=%j", port => {
		process.env.SMTP_PORT = port;

		expect(() => mailConfig()).toThrow("Invalid mail env config");
	});
});
