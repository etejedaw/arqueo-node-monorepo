import { HttpClient } from "@angular/common/http";
import { DOCUMENT, inject, Injectable, signal } from "@angular/core";

import { environment } from "../../../environments/environment";
import { type AvailableUpdate } from "../models";

export const DISMISSED_VERSION_STORAGE_KEY = "arqueo-dismissed-version";

@Injectable({ providedIn: "root" })
export class UpdatesService {
	private readonly http = inject(HttpClient);
	private readonly document = inject(DOCUMENT);
	private readonly dismissedState = signal(this.readDismissedVersion());

	readonly dismissedVersion = this.dismissedState.asReadonly();

	find() {
		return this.http.get<AvailableUpdate>(
			`${environment.apiUrl}/releases/update`
		);
	}

	dismiss(version: string) {
		this.dismissedState.set(version);
		try {
			this.document.defaultView?.localStorage.setItem(
				DISMISSED_VERSION_STORAGE_KEY,
				version
			);
		} catch {
			return;
		}
	}

	private readDismissedVersion(): string | null {
		try {
			return (
				this.document.defaultView?.localStorage.getItem(
					DISMISSED_VERSION_STORAGE_KEY
				) ?? null
			);
		} catch {
			return null;
		}
	}
}
