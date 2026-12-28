import { registerAs } from "@nestjs/config";

const MINUTE_MS = 60_000;
const PROD_DELAY_MS = 5 * MINUTE_MS;
const DEV_DELAY_MS = MINUTE_MS;

export default registerAs("section-notices", () => ({
	delayMs: process.env.NODE_ENV === "prod" ? PROD_DELAY_MS : DEV_DELAY_MS
}));
