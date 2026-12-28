export type UserRole = "user" | "admin";

export interface User {
	id: string;
	name: string;
	email: string;
	role: UserRole;
}

export interface AdministeredUser {
	id: string;
	name: string;
	email: string;
	isAdmin: boolean;
}

export interface AccountChanges {
	name?: string;
	email?: string;
}
