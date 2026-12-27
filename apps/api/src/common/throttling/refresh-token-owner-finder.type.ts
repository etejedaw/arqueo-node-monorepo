import type { Request } from "express";

export type RefreshTokenOwnerFinder = (
	request: Request
) => Promise<string | null>;
