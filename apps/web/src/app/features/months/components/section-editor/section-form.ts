import {
	type CreateSectionBody,
	type Section,
	type SectionCode,
	type UpdateSectionBody
} from "../../../../core/models";
import { parseCountText } from "../../../../shared/utils/amount-text";
import {
	type SectionEditorData,
	type SectionFormModel,
	type SectionLink
} from "./section-editor.model";

// accents and other combining marks left after NFD, like the tilde of "ñ"
const COMBINING_MARKS = /\p{M}/gu;
const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]+/gu;

const WHOLE_SHARE_VALUE = 100;
const HALF_SHARE_VALUE = 50;

function comparableName(name: string): string {
	return name
		.normalize("NFD")
		.replace(COMBINING_MARKS, "")
		.toLowerCase()
		.replace(NOT_LETTER_OR_DIGIT, " ")
		.trim();
}

export function initialSectionModel(data: SectionEditorData): SectionFormModel {
	const section = data.section;
	if (section) {
		return {
			name: section.name,
			type: section.type,
			isShared:
				section.shareValue !== WHOLE_SHARE_VALUE ||
				section.defaultContactId !== null,
			shareValue: String(section.shareValue),
			alreadyCounted: !section.countsInTotal,
			autoPaid: section.autoPaid,
			recurringByDefault: section.recurringByDefault,
			repeatExisting: false,
			description: section.description ?? "",
			defaultContactId: section.defaultContactId ?? "",
			notifyContact: section.notifyContact
		};
	}
	return {
		name: "",
		type: data.type,
		isShared: false,
		shareValue: String(WHOLE_SHARE_VALUE),
		alreadyCounted: false,
		autoPaid: false,
		recurringByDefault: false,
		repeatExisting: false,
		description: "",
		defaultContactId: "",
		notifyContact: false
	};
}

export function withDefaultContact(
	model: SectionFormModel,
	defaultContactId: string
): SectionFormModel {
	return {
		...model,
		defaultContactId,
		notifyContact:
			model.notifyContact && model.defaultContactId === defaultContactId
	};
}

export function withShared(
	model: SectionFormModel,
	isShared: boolean
): SectionFormModel {
	const startsWhole = model.shareValue === String(WHOLE_SHARE_VALUE);
	return {
		...model,
		isShared,
		shareValue:
			isShared && startsWhole
				? String(HALF_SHARE_VALUE)
				: model.shareValue
	};
}

export function matchingCode(
	name: string,
	codes: readonly SectionCode[],
	sections: readonly Section[]
): SectionCode | null {
	const wanted = comparableName(name);
	if (!wanted) {
		return null;
	}
	const inThisMonth = new Set(sections.map(section => section.code));
	return (
		codes.find(
			code =>
				!inThisMonth.has(code.code) &&
				(comparableName(code.name) === wanted ||
					comparableName(code.code) === wanted)
		) ?? null
	);
}

function defaultContactOf(model: SectionFormModel): string | null {
	const appliesToRows = model.type === "income" || model.isShared;
	return (appliesToRows && model.defaultContactId) || null;
}

export function createSectionBody(
	model: SectionFormModel,
	match: SectionCode | null,
	link: SectionLink
): CreateSectionBody {
	const isExpense = model.type === "expense";
	const body: CreateSectionBody = {
		name: model.name.trim(),
		type: model.type,
		countsInTotal: !(isExpense && model.alreadyCounted),
		recurringByDefault: model.recurringByDefault
	};
	if (isExpense) {
		body.autoPaid = model.autoPaid;
		body.shareValue = model.isShared
			? (parseCountText(model.shareValue) ?? 0)
			: WHOLE_SHARE_VALUE;
	}
	const description = model.description.trim();
	if (description) {
		body.description = description;
	}
	const defaultContactId = defaultContactOf(model);
	if (defaultContactId) {
		body.defaultContactId = defaultContactId;
		if (model.notifyContact) {
			body.notifyContact = true;
		}
	}
	if (match && link === "connect") {
		body.code = match.code;
	}
	if (match && link === "separate") {
		body.connect = false;
	}
	return body;
}

export function updateSectionBody(
	model: SectionFormModel,
	section: Section
): UpdateSectionBody {
	const body: UpdateSectionBody = {};
	const name = model.name.trim();
	if (name !== section.name) {
		body.name = name;
	}
	const isShared = section.type === "expense" && model.isShared;
	const shareValue = isShared
		? (parseCountText(model.shareValue) ?? section.shareValue)
		: WHOLE_SHARE_VALUE;
	if (shareValue !== section.shareValue) {
		body.shareValue = shareValue;
	}
	const countsInTotal = !model.alreadyCounted;
	if (countsInTotal !== section.countsInTotal) {
		body.countsInTotal = countsInTotal;
	}
	const autoPaid = section.type === "expense" && model.autoPaid;
	if (autoPaid !== section.autoPaid) {
		body.autoPaid = autoPaid;
	}
	if (model.recurringByDefault !== section.recurringByDefault) {
		body.recurringByDefault = model.recurringByDefault;
	}
	const description = model.description.trim() || null;
	if (description !== (section.description || null)) {
		body.description = description;
	}
	const defaultContactId = defaultContactOf(model);
	if (defaultContactId !== section.defaultContactId) {
		body.defaultContactId = defaultContactId;
	}
	const notifyContact = defaultContactId !== null && model.notifyContact;
	if (notifyContact !== section.notifyContact) {
		body.notifyContact = notifyContact;
	}
	return body;
}
