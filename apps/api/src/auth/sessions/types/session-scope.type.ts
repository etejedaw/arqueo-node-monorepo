export const SESSION_SCOPES = ["others", "all"] as const;

export type SessionScope = (typeof SESSION_SCOPES)[number];
