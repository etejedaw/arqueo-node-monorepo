import { type User } from "../../core/models";
import { type PasswordRule } from "../ui/password-rules/ui-password-rules.model";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 15;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;
const DIGIT = /\d/;
const SYMBOL = /[\p{P}\p{S}]/u;

const MIN_PERSONAL_FRAGMENT_LENGTH = 3;
const COMBINING_MARKS = /\p{M}/gu;
const WORD_SEPARATORS = /[^\p{L}\p{N}]+/u;

export function passwordLength(password: string): number {
	return Array.from(password).length;
}

export function policyRules(password: string): PasswordRule[] {
	const length = passwordLength(password);
	return [
		{
			label: `Entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres`,
			isMet:
				length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH
		},
		{
			label: "Una mayúscula y una minúscula",
			isMet:
				UPPERCASE_LETTER.test(password) &&
				LOWERCASE_LETTER.test(password)
		},
		{ label: "Un número", isMet: DIGIT.test(password) },
		{ label: "Un símbolo, como - ! # o ?", isMet: SYMBOL.test(password) }
	];
}

export function matchRules(password: string, repeated: string): PasswordRule[] {
	return [
		{
			label: "Las dos contraseñas coinciden",
			isMet: password !== "" && password === repeated
		}
	];
}

export function containsPersonalData(
	password: string,
	{ name, email }: Pick<User, "name" | "email">
): boolean {
	const comparablePassword = toComparable(password);
	const localPart = toComparable(email.slice(0, email.lastIndexOf("@")));
	const fragments = [
		...toComparable(name).split(WORD_SEPARATORS),
		localPart,
		...localPart.split(WORD_SEPARATORS)
	];
	return fragments.some(
		fragment =>
			Array.from(fragment).length >= MIN_PERSONAL_FRAGMENT_LENGTH &&
			comparablePassword.includes(fragment)
	);
}

function toComparable(text: string): string {
	return text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();
}
