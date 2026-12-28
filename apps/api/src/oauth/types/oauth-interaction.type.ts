import type { Provider } from "oidc-provider";

export type OauthInteraction = Awaited<
	ReturnType<Provider["interactionDetails"]>
>;
