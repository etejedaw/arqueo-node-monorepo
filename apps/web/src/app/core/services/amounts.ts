import { inject, Injectable, InjectionToken, signal } from "@angular/core";

export const AMOUNTS_START_HIDDEN = new InjectionToken<boolean>(
	"AMOUNTS_START_HIDDEN",
	{ providedIn: "root", factory: () => true }
);

@Injectable({ providedIn: "root" })
export class AmountsService {
	private readonly startsHidden = inject(AMOUNTS_START_HIDDEN);
	private readonly hiddenState = signal(this.startsHidden);

	readonly hidden = this.hiddenState.asReadonly();

	toggle() {
		this.hiddenState.update(hidden => !hidden);
	}

	reset() {
		this.hiddenState.set(this.startsHidden);
	}
}
