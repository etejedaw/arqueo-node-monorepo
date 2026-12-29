export interface Contact {
	id: string;
	name: string;
	alias: string | null;
	email: string | null;
	sharedByEmail: boolean;
	createdAt: string;
	updatedAt: string;
	deletedAt: string | null;
}

export type ContactScope = "active" | "all";

export interface CreateContactBody {
	name: string;
	alias?: string | null;
	email?: string | null;
}

export type UpdateContactBody = Partial<CreateContactBody>;
