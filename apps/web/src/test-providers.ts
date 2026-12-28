import { type Provider } from "@angular/core";

import { AMOUNTS_START_HIDDEN } from "./app/core/services/amounts";

const providers: Provider[] = [
	{ provide: AMOUNTS_START_HIDDEN, useValue: false }
];

export default providers;
