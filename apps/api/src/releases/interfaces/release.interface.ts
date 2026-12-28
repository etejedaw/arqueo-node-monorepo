export interface Release {
	date: string;
	order: number;
	version?: string;
	tag: string;
	title: string;
	icon: string;
	pitch: string;
	highlights: string[];
}
