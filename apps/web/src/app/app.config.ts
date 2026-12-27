import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
	type ApplicationConfig,
	inject,
	isDevMode,
	provideAppInitializer,
	provideBrowserGlobalErrorListeners
} from "@angular/core";
import {
	PreloadAllModules,
	provideRouter,
	withPreloading
} from "@angular/router";
import { provideServiceWorker } from "@angular/service-worker";
import { firstValueFrom } from "rxjs";

import { routes } from "./app.routes";
import { authInterceptor } from "./core/interceptors/auth-interceptor";
import { errorInterceptor } from "./core/interceptors/error-interceptor";
import { provideAppLocale } from "./core/locale/app-locale";
import { AuthService } from "./core/services/auth";

export const appConfig: ApplicationConfig = {
	providers: [
		provideBrowserGlobalErrorListeners(),
		provideAppLocale(),
		provideRouter(routes, withPreloading(PreloadAllModules)),
		provideHttpClient(
			withInterceptors([authInterceptor, errorInterceptor])
		),
		provideAppInitializer(() =>
			firstValueFrom(inject(AuthService).restoreSession())
		),
		provideServiceWorker("ngsw-worker.js", {
			enabled: !isDevMode(),
			registrationStrategy: "registerWhenStable:30000"
		})
	]
};
