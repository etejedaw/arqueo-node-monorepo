import type { UpdateUserDto } from "../dto/update-user.dto";
import type { User } from "../entities/user.entity";

export interface UserUpdate {
	user: User;
	changedFields: (keyof UpdateUserDto)[];
}
