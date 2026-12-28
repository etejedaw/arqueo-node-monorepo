export interface BrandedEmail {
	subject: string;
	preheader: string;
	eyebrow: string;
	heading: string;
	paragraphs: string[];
	action: { label: string; url: string };
	notes: string[];
	footnote: string;
}
