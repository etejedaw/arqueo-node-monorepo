import type { PasswordOwner } from "./password-owner.interface";

export const PASSWORD_POLICY = {
	minLength: 8,
	maxLength: 15
} as const;

const MIN_PERSONAL_FRAGMENT_LENGTH = 3;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;
const DIGIT = /\d/;
const SYMBOL = /[\p{P}\p{S}]/u;
const COMBINING_MARKS = /\p{M}/gu;
const WORD_SEPARATORS = /[^\p{L}\p{N}]+/u;

export function hasRequiredCharacters(password: unknown): boolean {
	return (
		typeof password === "string" &&
		[UPPERCASE_LETTER, LOWERCASE_LETTER, DIGIT, SYMBOL].every(pattern =>
			pattern.test(password)
		)
	);
}

export function containsPersonalData(
	password: string,
	{ name, email }: PasswordOwner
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
