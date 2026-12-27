export type ItemSplit = "none" | "percent" | "fixed";

export type ItemEffect = "add" | "subtract";

export interface ItemFormModel {
	description: string;
	effect: ItemEffect;
	amount: string;
	date: string;
	split: ItemSplit;
	splitValue: string;
}
