import { provideHttpClient } from "@angular/common/http";
import {
	HttpTestingController,
	provideHttpClientTesting
} from "@angular/common/http/testing";
import { type Type } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { render } from "@testing-library/angular";
import { NgpDialogRef } from "ng-primitives/dialog";
import { vi } from "vitest";

import { provideAppLocale } from "../../../core/locale/app-locale";
import { ToastService } from "../../../core/services/toast";

export async function renderDialog(component: Type<unknown>, data: unknown) {
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn()
		}))
	);
	const close = vi.fn();
	const toast = { success: vi.fn(), error: vi.fn() };
	await render(component, {
		providers: [
			provideHttpClient(),
			provideHttpClientTesting(),
			provideAppLocale(),
			{ provide: ToastService, useValue: toast },
			{ provide: NgpDialogRef, useValue: { data, close } }
		]
	});
	return { close, toast, httpTesting: TestBed.inject(HttpTestingController) };
}

export function failWith(code: string, status: number) {
	return [
		{ statusCode: status, code, message: code },
		{ status, statusText: code }
	] as const;
}
