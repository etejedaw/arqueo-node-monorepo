export const PASSWORD_LINK_KINDS = ["recovery", "reset"] as const;

export type PasswordLinkKind = (typeof PASSWORD_LINK_KINDS)[number];
