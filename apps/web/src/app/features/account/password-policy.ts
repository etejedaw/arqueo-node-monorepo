import { type User } from "../../core/models";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 15;
export const UPPERCASE_LETTER = /\p{Lu}/u;
export const LOWERCASE_LETTER = /\p{Ll}/u;
export const DIGIT = /\d/;
export const SYMBOL = /[\p{P}\p{S}]/u;

const MIN_PERSONAL_FRAGMENT_LENGTH = 3;
const COMBINING_MARKS = /\p{M}/gu;
const WORD_SEPARATORS = /[^\p{L}\p{N}]+/u;

export function passwordLength(password: string): number {
	return Array.from(password).length;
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
