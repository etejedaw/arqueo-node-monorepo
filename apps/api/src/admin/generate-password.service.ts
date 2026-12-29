import { randomInt } from "node:crypto";

import { Injectable } from "@nestjs/common";

import type { PasswordOwner } from "../common/passwords/password-owner.interface";
import {
	containsPersonalData,
	hasRequiredCharacters,
	PASSWORD_POLICY
} from "../common/passwords/password-policy";
import { GENERATED_PASSWORD_CHARACTERS } from "./admin.constants";

@Injectable()
export class GeneratePasswordService {
	generatePassword(owner: PasswordOwner): string {
		let password: string;
		do password = this.randomCharacters();
		while (
			!hasRequiredCharacters(password) ||
			containsPersonalData(password, owner)
		);

		return password;
	}

	private randomCharacters(): string {
		return Array.from(
			{ length: PASSWORD_POLICY.maxLength },
			() =>
				GENERATED_PASSWORD_CHARACTERS[
					randomInt(GENERATED_PASSWORD_CHARACTERS.length)
				]
		).join("");
	}
}
