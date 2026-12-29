import { FindOperator } from "typeorm";

export interface UserSessions {
	userId: string;
	id?: string | FindOperator<string>;
}
