import { type Routes } from "@angular/router";

import { adminGuard } from "./core/guards/admin-guard";
import { authGuard } from "./core/guards/auth-guard";
import { guestGuard } from "./core/guards/guest-guard";
import {
	contactSummaryTitle,
	isContactPath,
	monthContactsTitle
} from "./features/contact-summary/contact-summary-route";
import { creditorPath } from "./features/debts/debts-route";
import {
	isMonthPath,
	monthTitle,
	redirectToCurrentMonth
} from "./features/months/month-route";

export const routes: Routes = [
	{
		path: "login",
		title: "Iniciar sesión · Arqueo",
		canActivate: [guestGuard],
		loadComponent: () =>
			import("./features/auth/login/login").then(m => m.Login)
	},
	{
		path: "forgot-password",
		title: "Recuperar la contraseña · Arqueo",
		loadComponent: () =>
			import("./features/auth/forgot-password/forgot-password").then(
				m => m.ForgotPassword
			)
	},
	{
		path: "recover-password",
		title: "Elegir una contraseña nueva · Arqueo",
		loadComponent: () =>
			import("./features/auth/recover-password/recover-password").then(
				m => m.RecoverPassword
			)
	},
	{
		path: "connect/:uid",
		title: "Conectar una app · Arqueo",
		canActivate: [authGuard],
		loadComponent: () =>
			import("./features/connect/connect-page/connect-page").then(
				m => m.ConnectPage
			)
	},
	{
		path: "",
		canActivate: [authGuard],
		loadComponent: () => import("./layout/layout").then(m => m.Layout),
		children: [
			{
				path: "",
				pathMatch: "full",
				redirectTo: redirectToCurrentMonth
			},
			{
				path: "months/:year/:month",
				canMatch: [isMonthPath],
				title: monthTitle,
				loadComponent: () =>
					import("./features/months/month-page/month-page").then(
						m => m.MonthPage
					)
			},
			{
				path: "contacts",
				title: "Contactos · Arqueo",
				loadComponent: () =>
					import("./features/contacts/contacts-page/contacts-page").then(
						m => m.ContactsPage
					)
			},
			{
				path: "debts",
				pathMatch: "full",
				title: "Lo que debo · Arqueo",
				loadComponent: () =>
					import("./features/debts/debts-page/debts-page").then(
						m => m.DebtsPage
					)
			},
			{
				matcher: creditorPath,
				title: "Lo que debo · Arqueo",
				loadComponent: () =>
					import("./features/debts/creditor-page/creditor-page").then(
						m => m.CreditorPage
					)
			},
			{
				path: "account",
				loadComponent: () =>
					import("./features/account/account-page/account-page").then(
						m => m.AccountPage
					),
				children: [
					{ path: "", pathMatch: "full", redirectTo: "profile" },
					{
						path: "profile",
						title: "Mi cuenta · Arqueo",
						loadComponent: () =>
							import("./features/account/components/profile-form/profile-form").then(
								m => m.ProfileForm
							)
					},
					{
						path: "security",
						title: "Seguridad · Arqueo",
						loadComponent: () =>
							import("./features/account/security-page/security-page").then(
								m => m.SecurityPage
							)
					},
					{
						path: "activity",
						title: "Actividad · Arqueo",
						loadComponent: () =>
							import("./features/account/activity-page/activity-page").then(
								m => m.ActivityPage
							)
					},
					{
						path: "integrations",
						title: "Integraciones · Arqueo",
						loadComponent: () =>
							import("./features/account/components/connected-apps/connected-apps").then(
								m => m.ConnectedApps
							)
					},
					{
						path: "users",
						title: "Usuarios · Arqueo",
						canActivate: [adminGuard],
						loadComponent: () =>
							import("./features/account/users-page/users-page").then(
								m => m.UsersPage
							)
					},
					{
						path: "releases",
						title: "Novedades · Arqueo",
						loadComponent: () =>
							import("./features/releases/releases-page/releases-page").then(
								m => m.ReleasesPage
							)
					}
				]
			},
			{ path: "releases", redirectTo: "/account/releases" },
			{
				path: "months/:year/:month/contacts",
				canMatch: [isMonthPath],
				title: monthContactsTitle,
				loadComponent: () =>
					import("./features/contact-summary/month-contacts-page/month-contacts-page").then(
						m => m.MonthContactsPage
					)
			},
			{
				path: "months/:year/:month/contacts/:contactId",
				canMatch: [isMonthPath, isContactPath],
				title: contactSummaryTitle,
				loadComponent: () =>
					import("./features/contact-summary/contact-summary-page/contact-summary-page").then(
						m => m.ContactSummaryPage
					)
			},
			{
				path: "403",
				title: "Sin acceso · Arqueo",
				loadComponent: () =>
					import("./features/error-pages/forbidden").then(
						m => m.Forbidden
					)
			},
			{
				path: "**",
				title: "Página no encontrada · Arqueo",
				loadComponent: () =>
					import("./features/error-pages/not-found").then(
						m => m.NotFound
					)
			}
		]
	}
];
