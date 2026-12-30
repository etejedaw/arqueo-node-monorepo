import { INestApplication } from "@nestjs/common";
import { InMemoryMailTransport, MailTransport } from "@nestjs/mail";
import { NestExpressApplication } from "@nestjs/platform-express";
import { AbstractLoader, ExpressLoader } from "@nestjs/serve-static";
import { Test } from "@nestjs/testing";
import { getStorageToken, ThrottlerStorage } from "@nestjs/throttler";
import request from "supertest";
import { App } from "supertest/types";
import { DataSource } from "typeorm";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { LockoutsService } from "../../src/auth/lockouts/lockouts.service";
import { MailService } from "../../src/mail/mail.service";
import { truncateAllTables } from "./database.helper";

const LOCALHOST = "127.0.0.1";

let currentApp: INestApplication<App> | undefined;

const unlimitedThrottlerStorage: ThrottlerStorage = {
	increment: () =>
		Promise.resolve({
			totalHits: 1,
			timeToExpire: 0,
			isBlocked: false,
			timeToBlockExpire: 0
		})
};

interface TestAppOptions {
	throttlerStorage?: ThrottlerStorage;
}

export async function createTestApp({
	throttlerStorage = unlimitedThrottlerStorage
}: TestAppOptions = {}): Promise<INestApplication<App>> {
	const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
		.overrideProvider(getStorageToken())
		.useValue(throttlerStorage)
		.overrideProvider(AbstractLoader)
		.useClass(ExpressLoader)
		.overrideProvider(MailTransport)
		.useValue(new InMemoryMailTransport())
		.compile();

	const app = moduleRef.createNestApplication<NestExpressApplication>({
		logger: false,
		bodyParser: false
	});
	configureApp(app);
	await app.listen(0, LOCALHOST);

	return app;
}

export function useTestApp(options: TestAppOptions = {}): void {
	beforeAll(async () => {
		currentApp = await createTestApp(options);
	});

	beforeEach(async () => {
		await truncateAllTables(testApp().get(DataSource));
		forgetLoginAttempts();
		testMailbox().clear();
	});

	afterAll(async () => {
		await currentApp?.close();
		currentApp = undefined;
	});
}

export function useInstanceWithoutMail(): void {
	let isConfigured: jest.SpyInstance;

	beforeEach(() => {
		isConfigured = jest
			.spyOn(MailService.prototype, "isConfigured", "get")
			.mockReturnValue(false);
	});

	afterEach(() => {
		isConfigured.mockRestore();
	});
}

function forgetLoginAttempts(): void {
	Object.assign(testApp().get(LockoutsService), new LockoutsService());
}

export function testApp(): INestApplication<App> {
	if (!currentApp)
		throw new Error("Call useTestApp() at the top of the test file");

	return currentApp;
}

export function testMailbox(): InMemoryMailTransport {
	return testApp().get(MailTransport, { strict: false });
}

export function api() {
	return request(testApp().getHttpServer());
}
