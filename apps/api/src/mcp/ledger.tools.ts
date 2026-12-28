import { Injectable, UseFilters } from "@nestjs/common";
import type { McpContext } from "@nestjs/mcp";
import { Tool } from "@nestjs/mcp";

import { AdjustmentsService } from "../adjustments/adjustments.service";
import type { Adjustment } from "../adjustments/entities/adjustment.entity";
import { AdjustmentResponse } from "../adjustments/responses/adjustment.response";
import { Serialize } from "../common/decorators/serialize.decorator";
import { FINANCES_WRITE_SCOPE } from "../oauth/oauth.constants";
import { CurrentMcpUser } from "./decorators/current-mcp-user.decorator";
import { CreateAdjustmentInputDto } from "./dto/create-adjustment-input.dto";
import { McpErrorsFilter } from "./filters/mcp-errors.filter";
import type { McpUser } from "./interfaces/mcp-user.interface";
import { createAdjustmentInput } from "./ledger.schemas";
import { WRITE_TOOL } from "./mcp.constants";

@UseFilters(McpErrorsFilter)
@Injectable()
export class LedgerTools {
	constructor(private readonly adjustmentsService: AdjustmentsService) {}

	@Serialize(AdjustmentResponse)
	@Tool({
		name: "create_adjustment",
		title: "Add an adjustment",
		description:
			"Adds a manual line to what a contact has to pay in a month, like a balance left from the month before. It does not count in the month's totals: use a transaction for an income or an expense.",
		inputSchema: createAdjustmentInput,
		annotations: WRITE_TOOL,
		scopes: [FINANCES_WRITE_SCOPE]
	})
	async createAdjustment(
		{ year, month, adjustment }: CreateAdjustmentInputDto,
		_context: McpContext,
		@CurrentMcpUser() user: McpUser
	): Promise<Adjustment> {
		return await this.adjustmentsService.create(
			user.id,
			year,
			month,
			adjustment
		);
	}
}
