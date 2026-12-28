import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";

import { environment } from "../../../environments/environment";
import { type VersionReleases } from "../../core/models";

@Injectable({ providedIn: "root" })
export class ReleasesService {
	private readonly http = inject(HttpClient);

	list() {
		return this.http.get<VersionReleases[]>(
			`${environment.apiUrl}/releases`
		);
	}
}
