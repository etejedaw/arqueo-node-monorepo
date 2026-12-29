export const VALIDATION_MESSAGES: Partial<Record<string, string>> = {
	arrayMaxSize: "Has too many elements",
	arrayMinSize: "Needs at least one element",
	hasNullCharacter: "Contains a character that cannot be saved",
	hasRequiredCharacters:
		"Needs an uppercase letter, a lowercase letter, a number and a symbol",
	isArray: "Must be a list",
	isBoolean: "Must be true or false",
	isEmail: "Must be a valid email",
	isIn: "Is not a valid option",
	isInt: "Must be an integer",
	isNotEmpty: "Is required",
	isString: "Must be text",
	matches: "Does not have the correct format",
	max: "Is greater than the maximum allowed",
	maxLength: "Is too long",
	min: "Is less than the minimum allowed",
	minLength: "Is too short",
	whitelistValidation: "This field is not allowed"
};

export const DEFAULT_VALIDATION_MESSAGE = "Is not a valid value";
