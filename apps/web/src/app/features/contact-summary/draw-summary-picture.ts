import {
	type PictureColumn,
	type PictureTheme,
	type TextStyle
} from "./draw-summary-picture.model";
import {
	type PictureGroup,
	type PictureLine,
	type SummaryPicture
} from "./summary-picture.model";

const COLUMN_WIDTH = 440;
const PIXEL_RATIO = 2;
const MARGIN = 32;
const PADDING = 36;
const COLUMN_GAP = 16;
const CARD_PADDING = 14;
const ITEM_DATE_WIDTH = 58;
const CARD_RADIUS = 12;
const PAGE_RADIUS = 20;
const GROUP_GAP = 40;

export async function drawSummaryPicture(
	picture: SummaryPicture
): Promise<Blob> {
	const theme = readTheme();
	const styles = textStyles(theme);
	await Promise.all(
		Object.values(styles).map(({ font }) => document.fonts.load(font))
	);
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	if (!context) {
		throw new Error("The browser cannot draw the summary");
	}
	const { width, height, paint } = layOut(context, picture, theme, styles);
	canvas.width = width * PIXEL_RATIO;
	canvas.height = Math.ceil(height * PIXEL_RATIO);
	context.scale(PIXEL_RATIO, PIXEL_RATIO);
	paint();
	return await toPng(canvas);
}

function readTheme(): PictureTheme {
	const tokens = getComputedStyle(document.documentElement);
	const token = (name: string) => tokens.getPropertyValue(name).trim();
	return {
		canvas: token("--color-canvas"),
		surface: token("--color-surface"),
		tint: token("--color-tint"),
		line: token("--color-line"),
		text: token("--color-fg"),
		secondaryText: token("--color-fg-secondary"),
		mutedText: token("--color-fg-muted"),
		sans: token("--font-sans"),
		display: token("--font-display")
	};
}

function textStyles(theme: PictureTheme) {
	const { text, secondaryText, mutedText, sans, display } = theme;
	return {
		month: { font: `500 15px ${sans}`, color: mutedText, lineHeight: 22 },
		name: { font: `600 44px ${display}`, color: text, lineHeight: 48 },
		heading: { font: `600 22px ${display}`, color: text, lineHeight: 28 },
		hint: { font: `400 13px ${sans}`, color: mutedText, lineHeight: 18 },
		line: { font: `400 16px ${sans}`, color: text, lineHeight: 22 },
		amount: { font: `500 16px ${sans}`, color: text, lineHeight: 22 },
		detail: { font: `400 13px ${sans}`, color: mutedText, lineHeight: 18 },
		item: {
			font: `400 14px ${sans}`,
			color: secondaryText,
			lineHeight: 20
		},
		strong: { font: `600 16px ${sans}`, color: text, lineHeight: 24 },
		subtotal: { font: `600 20px ${display}`, color: text, lineHeight: 24 },
		total: { font: `600 44px ${display}`, color: text, lineHeight: 48 }
	} satisfies Record<string, TextStyle>;
}

function layOut(
	context: CanvasRenderingContext2D,
	picture: SummaryPicture,
	theme: PictureTheme,
	styles: ReturnType<typeof textStyles>
) {
	const steps: (() => void)[] = [];
	const columnCount = Math.max(picture.columns.length, 1);
	const width = MARGIN * 2 + COLUMN_WIDTH * columnCount;
	const pageLeft = MARGIN;
	const pageRight = width - MARGIN;
	let y = MARGIN;

	function widthOf(text: string, style: TextStyle): number {
		context.font = style.font;
		return context.measureText(text).width;
	}

	function write(
		text: string,
		style: TextStyle,
		x: number,
		top: number,
		align: CanvasTextAlign = "left"
	) {
		steps.push(() => {
			context.font = style.font;
			context.fillStyle = style.color;
			context.textAlign = align;
			context.textBaseline = "middle";
			context.fillText(text, x, top + style.lineHeight / 2);
		});
	}

	function writeWrapped(
		text: string,
		style: TextStyle,
		x: number,
		maxWidth: number
	) {
		for (const row of wrapText(text, maxWidth, part =>
			widthOf(part, style)
		)) {
			write(row, style, x, y);
			y += style.lineHeight;
		}
	}

	function fillBox(
		color: string,
		x: number,
		top: number,
		width: number,
		height: number,
		radius: number
	) {
		context.fillStyle = color;
		context.beginPath();
		context.roundRect(x, top, width, height, radius);
		context.fill();
	}

	function rule({ left, right }: PictureColumn) {
		const top = y;
		steps.push(() => fillBox(theme.line, left, top, right - left, 1, 0));
		y += 1;
	}

	function card({ left, right }: PictureColumn, content: () => void) {
		const top = y;
		const position = steps.length;
		y += CARD_PADDING;
		content();
		y += CARD_PADDING;
		const height = y - top;
		steps.splice(position, 0, () =>
			fillBox(theme.tint, left, top, right - left, height, CARD_RADIUS)
		);
	}

	function lineOfGroup(
		{ description, detail, amount, items }: PictureLine,
		column: PictureColumn
	) {
		const { left, right } = column;
		rule(column);
		y += 10;
		write(amount, styles.amount, right, y, "right");
		const textWidth =
			right - left - COLUMN_GAP - widthOf(amount, styles.amount);
		writeWrapped(description, styles.line, left, textWidth);
		if (detail) {
			writeWrapped(detail, styles.detail, left, textWidth);
		}
		y += 10;
		if (items.length === 0) {
			return;
		}
		card(column, () => {
			const itemLeft = left + CARD_PADDING;
			const itemRight = right - CARD_PADDING;
			const descriptionLeft = itemLeft + ITEM_DATE_WIDTH;
			for (const item of items) {
				write(item.date, styles.detail, itemLeft, y + 1);
				write(item.amount, styles.item, itemRight, y, "right");
				writeWrapped(
					item.description,
					styles.item,
					descriptionLeft,
					itemRight -
						descriptionLeft -
						COLUMN_GAP -
						widthOf(item.amount, styles.item)
				);
			}
		});
		y += 12;
	}

	function group(
		{ heading, hint, lines, subtotal }: PictureGroup,
		column: PictureColumn
	) {
		const { left, right } = column;
		writeWrapped(heading, styles.heading, left, right - left);
		y += 2;
		writeWrapped(hint, styles.hint, left, right - left);
		y += 12;
		lines.forEach(line => lineOfGroup(line, column));
		card(column, () => {
			write("Subtotal", styles.strong, left + CARD_PADDING, y);
			write(subtotal, styles.subtotal, right - CARD_PADDING, y, "right");
			y += styles.strong.lineHeight;
		});
	}

	function header() {
		write(picture.month, styles.month, pageLeft, y);
		write(picture.totalLabel, styles.month, pageRight, y, "right");
		y += styles.month.lineHeight + 4;
		write(picture.total, styles.total, pageRight, y, "right");
		writeWrapped(
			picture.name,
			styles.name,
			pageLeft,
			pageRight -
				pageLeft -
				COLUMN_GAP -
				widthOf(picture.total, styles.total)
		);
	}

	header();
	if (picture.columns.length === 0) {
		return { width, height: y + MARGIN, paint: () => paintOn(y + MARGIN) };
	}

	y += 28;
	const pageTop = y;
	const columnBottoms = picture.columns.map((groups, index) => {
		const left = pageLeft + COLUMN_WIDTH * index;
		const column = {
			left: left + PADDING,
			right: left + COLUMN_WIDTH - PADDING
		};
		y = pageTop + PADDING;
		groups.forEach((content, position) => {
			y += position > 0 ? GROUP_GAP : 0;
			group(content, column);
		});
		return y + PADDING;
	});
	const pageBottom = Math.max(...columnBottoms);
	const height = pageBottom + MARGIN;

	function paintOn(totalHeight: number) {
		fillBox(theme.canvas, 0, 0, width, totalHeight, 0);
		steps.forEach(step => step());
	}

	steps.unshift(() => {
		const pageHeight = pageBottom - pageTop;
		fillBox(
			theme.surface,
			pageLeft,
			pageTop,
			pageRight - pageLeft,
			pageHeight,
			PAGE_RADIUS
		);
		if (columnCount > 1) {
			fillBox(
				theme.line,
				pageLeft + COLUMN_WIDTH,
				pageTop,
				1,
				pageHeight,
				0
			);
		}
	});
	return { width, height, paint: () => paintOn(height) };
}

export function wrapText(
	text: string,
	maxWidth: number,
	widthOf: (text: string) => number
): string[] {
	const rows: string[] = [];
	let row = "";
	for (const word of text.split(/\s+/)) {
		const candidate = row ? `${row} ${word}` : word;
		if (widthOf(candidate) <= maxWidth) {
			row = candidate;
			continue;
		}
		if (row) {
			rows.push(row);
		}
		row = "";
		for (const character of word) {
			if (row && widthOf(row + character) > maxWidth) {
				rows.push(row);
				row = "";
			}
			row += character;
		}
	}
	return [...rows, row];
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			blob =>
				blob
					? resolve(blob)
					: reject(new Error("The summary could not be drawn")),
			"image/png"
		)
	);
}
