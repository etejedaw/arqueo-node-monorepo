import { MigrationInterface } from "typeorm";

import { CreateUsersTable1789444724360 } from "./1789444724360-CreateUsersTable";
import { CreateBudgetTables1797805436196 } from "./1797805436196-CreateBudgetTables";
import { CreateRefreshTokensTable1797818558903 } from "./1797818558903-CreateRefreshTokensTable";
import { AddPasswordChangedAtToUsers1797882748188 } from "./1797882748188-AddPasswordChangedAtToUsers";
import { AddRecurringByDefaultToSections1798232054744 } from "./1798232054744-AddRecurringByDefaultToSections";
import { CreateTransactionSeries1798232426526 } from "./1798232426526-CreateTransactionSeries";
import { AddContacts1798275353673 } from "./1798275353673-AddContacts";
import { AddSessionExpiresAtToRefreshTokens1798354275825 } from "./1798354275825-AddSessionExpiresAtToRefreshTokens";
import { RemoveShareTypeFromSections1798416984007 } from "./1798416984007-RemoveShareTypeFromSections";
import { AddAutoPaidToSections1798418719232 } from "./1798418719232-AddAutoPaidToSections";
import { AddDateToTransactions1798421687373 } from "./1798421687373-AddDateToTransactions";
import { AddAliasToContacts1798423045128 } from "./1798423045128-AddAliasToContacts";
import { CreateOauthRecords1798428183395 } from "./1798428183395-CreateOauthRecords";
import { AddClosedAtToPeriods1798484703412 } from "./1798484703412-AddClosedAtToPeriods";
import { AddSectionNotices1798488000000 } from "./1798488000000-AddSectionNotices";
import { CreateSessions1798491770341 } from "./1798491770341-CreateSessions";
import { CreateSecurityEvents1798525000000 } from "./1798525000000-CreateSecurityEvents";
import { AddPreviousEmailsToUsers1798527000000 } from "./1798527000000-AddPreviousEmailsToUsers";
import { AddSharedByEmailToContacts1798528000000 } from "./1798528000000-AddSharedByEmailToContacts";
import { CreatePasswordLinks1798590000000 } from "./1798590000000-CreatePasswordLinks";
import { CreateEmailLog1798591000000 } from "./1798591000000-CreateEmailLog";
import { CreateSummaryVersions1798756356061 } from "./1798756356061-CreateSummaryVersions";

export const migrations: (new () => MigrationInterface)[] = [
	CreateUsersTable1789444724360,
	CreateBudgetTables1797805436196,
	CreateRefreshTokensTable1797818558903,
	AddPasswordChangedAtToUsers1797882748188,
	AddRecurringByDefaultToSections1798232054744,
	CreateTransactionSeries1798232426526,
	AddContacts1798275353673,
	AddSessionExpiresAtToRefreshTokens1798354275825,
	RemoveShareTypeFromSections1798416984007,
	AddAutoPaidToSections1798418719232,
	AddDateToTransactions1798421687373,
	AddAliasToContacts1798423045128,
	CreateOauthRecords1798428183395,
	AddClosedAtToPeriods1798484703412,
	AddSectionNotices1798488000000,
	CreateSessions1798491770341,
	CreateSecurityEvents1798525000000,
	AddPreviousEmailsToUsers1798527000000,
	AddSharedByEmailToContacts1798528000000,
	CreatePasswordLinks1798590000000,
	CreateEmailLog1798591000000,
	CreateSummaryVersions1798756356061
];
