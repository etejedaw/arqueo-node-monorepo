import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";

import { UpdateNotice } from "./layout/update-notice/update-notice";

@Component({
	selector: "app-root",
	imports: [RouterOutlet, UpdateNotice],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: "<router-outlet /><app-update-notice />"
})
export class App {}
