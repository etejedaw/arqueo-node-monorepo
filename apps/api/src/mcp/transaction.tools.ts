import { Injectable, UseFilters } from "@nestjs/common";

import { McpErrorsFilter } from "./filters/mcp-errors.filter";

@UseFilters(McpErrorsFilter)
@Injectable()
export class TransactionTools {}
