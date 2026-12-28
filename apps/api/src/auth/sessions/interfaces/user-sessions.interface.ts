import { FindOperator } from "typeorm";

export interface UserSessions {
	userId: string;
	id?: FindOperator<string>;
}
