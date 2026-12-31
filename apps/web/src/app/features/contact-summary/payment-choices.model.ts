export interface ChoiceVersion {
	number: number;
	wasSent: boolean;
	moment: string;
}

export interface PaymentChoice {
	revision: string;
	total: number;
	isCurrent: boolean;
	isLastSent: boolean;
	version: ChoiceVersion | null;
}
