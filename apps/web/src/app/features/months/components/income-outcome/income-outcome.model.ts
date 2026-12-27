export interface IncomeParts {
	amount: number;
	myShare: number;
	debtorId: string;
	debtorName: string | null;
	restOwnerId: string;
	restOwnerName: string | null;
}

export interface OutcomeLine {
	label: string;
	amount: number;
	tone: "income" | "expense" | "neutral";
}
