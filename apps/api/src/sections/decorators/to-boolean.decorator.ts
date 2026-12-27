import { Transform, TransformFnParams } from "class-transformer";

export function ToBoolean(): PropertyDecorator {
	return Transform((params: TransformFnParams) => {
		const value = params.value as unknown;
		if (value === "true") return true;
		if (value === "false") return false;

		return value;
	});
}
