import type { CallToolResult } from "@modelcontextprotocol/server";
import { connectMcpClient } from "@nestjs/mcp/testing";

import { testApp } from "./app.helper";
import { createUserWithSession } from "./auth.helper";
import { connectAssistant, registerClient } from "./oauth.helper";

type McpClient = Awaited<ReturnType<typeof connectMcpClient>>;

let currentClient: McpClient | undefined;

export function useMcpClient(): void {
	beforeEach(async () => {
		await registerClient();
	});

	afterEach(async () => {
		await currentClient?.close();
		currentClient = undefined;
	});
}

export async function connectUser({ allowWrite = true } = {}) {
	const { user, authorization } = await createUserWithSession();
	const { access_token: token } = await connectAssistant(authorization, {
		allowWrite
	});
	const assistant = await connectMcpClient(testApp(), { token });
	currentClient = assistant;

	return { user, authorization, assistant };
}

export async function callTool(
	name: string,
	input: Record<string, unknown> = {}
): Promise<CallToolResult> {
	if (!currentClient) throw new Error("Call connectUser() first");

	return await currentClient.callTool({
		name,
		arguments: input
	});
}

export function toolBody(result: CallToolResult): unknown {
	const [content] = result.content;
	if (content.type !== "text") throw new Error("Expected a text result");

	return JSON.parse(content.text) as unknown;
}

export function expectToolError(result: CallToolResult, code: string): void {
	expect(result.isError).toBe(true);
	expect(toolBody(result)).toMatchObject({ code });
}
