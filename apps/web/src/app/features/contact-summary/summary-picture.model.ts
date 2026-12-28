export interface PictureItem {
	date: string;
	description: string;
	amount: string;
}

export interface PictureLine {
	description: string;
	detail: string;
	amount: string;
	items: PictureItem[];
}

export interface PictureGroup {
	heading: string;
	hint: string;
	lines: PictureLine[];
	subtotal: string;
}

export interface SummaryPicture {
	month: string;
	name: string;
	columns: PictureGroup[][];
	totalLabel: string;
	total: string;
}
