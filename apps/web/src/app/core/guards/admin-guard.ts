import { inject } from "@angular/core";
import { type CanActivateFn, Router } from "@angular/router";
import { catchError, map, of } from "rxjs";

import { AuthService } from "../services/auth";

export const adminGuard: CanActivateFn = () => {
	const auth = inject(AuthService);
	const router = inject(Router);
	const allowsAdmin = () => auth.isAdmin() || router.createUrlTree(["/403"]);
	if (auth.user()) {
		return allowsAdmin();
	}
	return auth.loadUser().pipe(
		map(allowsAdmin),
		catchError(() => of(router.createUrlTree(["/account"])))
	);
};
