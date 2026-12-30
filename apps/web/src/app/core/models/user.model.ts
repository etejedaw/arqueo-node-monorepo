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

export interface UserAccount extends AdministeredUser {
	createdAt: string;
	updatedAt: string;
	deletedAt: string | null;
}

export interface GeneratedPassword {
	password: string;
}

export interface EmailedPasswordLink {
	emailedTo: string;
	expiresInHours: number;
}

export type PasswordReset = GeneratedPassword | EmailedPasswordLink;

export interface CreatedUser extends AdministeredUser, GeneratedPassword {}

export type CreateUserBody = Omit<AdministeredUser, "id">;

export type UpdateUserBody = Partial<CreateUserBody>;

export interface AccountChanges {
	name?: string;
	email?: string;
}
