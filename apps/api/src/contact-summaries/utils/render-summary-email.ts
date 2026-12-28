import { html, SafeHtml } from "@nestjs/mail";

import {
	EMAIL_COLORS as COLORS,
	EMAIL_DISPLAY_STACK as DISPLAY_STACK,
	EMAIL_SANS_STACK as SANS_STACK
} from "../../common/email-theme/email-theme";
import { PROJECT_SITE_URL } from "../contact-summaries.constants";
import type { EmailChanges } from "../interfaces/email-changes.interface";
import type { EmailGroup } from "../interfaces/email-group.interface";
import type { EmailItem } from "../interfaces/email-item.interface";
import type { EmailLine } from "../interfaces/email-line.interface";
import type { RenderedSummary } from "../interfaces/rendered-summary.interface";
import type { SummaryEmail } from "../interfaces/summary-email.interface";

const COLUMN_WIDTH = 440;

export function renderSummaryEmail(email: SummaryEmail): RenderedSummary {
	return { subject: email.subject, html: renderHtml(email) };
}

function renderHtml(email: SummaryEmail): SafeHtml {
	const width = COLUMN_WIDTH * Math.max(email.columns.length, 1);

	return html`<!doctype html>
		<html lang="es">
			<head>
				<meta charset="utf-8" />
				<meta
					name="viewport"
					content="width=device-width, initial-scale=1"
				/>
				<meta name="color-scheme" content="light" />
				<meta name="supported-color-schemes" content="light" />
				<title>${email.subject}</title>
				<style>
					@media (max-width: 760px) {
						.outer {
							padding: 24px 12px !important;
						}
						.header,
						.column {
							display: block !important;
							width: auto !important;
							text-align: left !important;
						}
						.header-total {
							padding-top: 16px !important;
						}
						.figure {
							font-size: 34px !important;
							line-height: 40px !important;
						}
						.column {
							padding: 28px 20px !important;
						}
						.next-column {
							border-left: 0 !important;
							border-top: 1px solid ${COLORS.line} !important;
						}
					}
				</style>
			</head>
			<body style="margin:0;padding:0;background-color:${COLORS.canvas};">
				<table
					role="presentation"
					width="100%"
					cellpadding="0"
					cellspacing="0"
					border="0"
					bgcolor="${COLORS.canvas}"
					style="background-color:${COLORS.canvas};"
				>
					<tr>
						<td class="outer" align="center" style="padding:32px;">
							<table
								role="presentation"
								width="100%"
								cellpadding="0"
								cellspacing="0"
								border="0"
								style="max-width:${width}px;"
							>
								<tr>
									<td style="padding:0 0 28px;">
										${header(email)}
									</td>
								</tr>
								${
									email.changes &&
									html`<tr>
										<td style="padding:0 0 20px;">
											${changesCard(email.changes)}
										</td>
									</tr>`
								}
								${
									email.columns.length > 0 &&
									html`<tr>
										<td>${page(email.columns)}</td>
									</tr>`
								}
								<tr>
									<td
										style="padding:24px 0 0;font-family:${SANS_STACK};font-size:13px;line-height:18px;color:${COLORS.fgMuted};"
									>
										${email.senderName} te envía este
										resumen desde
										<a
											href="${PROJECT_SITE_URL}"
											target="_blank"
											style="color:${COLORS.brand};text-decoration:underline;"
											>Arqueo</a
										>.${email.footnote && html` ${email.footnote}`}
									</td>
								</tr>
							</table>
						</td>
					</tr>
				</table>
			</body>
		</html>`;
}

function header({ month, name, totalLabel, total }: SummaryEmail): SafeHtml {
	const label = `font-family:${SANS_STACK};font-size:15px;font-weight:500;line-height:22px;color:${COLORS.fgMuted};`;
	const figure = `font-family:${DISPLAY_STACK};font-size:44px;font-weight:600;line-height:48px;letter-spacing:-0.03em;color:${COLORS.fg};`;

	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
		>
			<tr>
				<td class="header" valign="top" style="text-align:left;">
					<p style="margin:0 0 4px;${label}">${month}</p>
					<h1
						class="figure"
						style="margin:0;word-break:break-word;${figure}"
					>
						${name}
					</h1>
				</td>
				<td
					class="header header-total"
					valign="top"
					style="text-align:right;"
				>
					<p style="margin:0 0 4px;${label}">${totalLabel}</p>
					<p
						class="figure"
						style="margin:0;white-space:nowrap;${figure}"
					>
						${total}
					</p>
				</td>
			</tr>
		</table>
	`;
}

function changesCard({ lines, note }: EmailChanges): SafeHtml {
	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			bgcolor="${COLORS.tint}"
			style="background-color:${COLORS.tint};border-radius:12px;"
		>
			<tr>
				<td
					style="padding:16px 20px;font-family:${SANS_STACK};font-size:15px;line-height:22px;word-break:break-word;color:${COLORS.fg};"
				>
					${lines.map(line => html`<p style="margin:0;">${line}</p>`)}
					${note && html`<p style="margin:8px 0 0;font-size:13px;line-height:18px;color:${COLORS.fgMuted};">${note}</p>`}
				</td>
			</tr>
		</table>
	`;
}

function page(columns: EmailGroup[][]): SafeHtml {
	const width = `${100 / columns.length}%`;

	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			bgcolor="${COLORS.surface}"
			style="background-color:${COLORS.surface};border-radius:20px;"
		>
			<tr>
				${columns.map(
					(groups, index) => html`
						<td
							class="${index > 0 ? "column next-column" : "column"}"
							width="${width}"
							valign="top"
							style="padding:36px;border-left:${index > 0 ? `1px solid ${COLORS.line}` : "0"};"
						>
							${groups.map(group)}
						</td>
					`
				)}
			</tr>
		</table>
	`;
}

function group(
	{ heading, hint, lines, subtotal }: EmailGroup,
	position: number
): SafeHtml {
	return html`
		<h2
			style="margin:${position > 0 ? "40px" : "0"} 0 2px;font-family:${DISPLAY_STACK};font-size:22px;font-weight:600;line-height:28px;letter-spacing:-0.02em;color:${COLORS.fg};"
		>
			${heading}
		</h2>
		<p
			style="margin:0 0 12px;font-family:${SANS_STACK};font-size:13px;line-height:18px;color:${COLORS.fgMuted};"
		>
			${hint}
		</p>
		${lines.map(lineOfGroup)}
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			bgcolor="${COLORS.tint}"
			style="background-color:${COLORS.tint};border-radius:12px;"
		>
			<tr>
				<td
					style="padding:14px;font-family:${SANS_STACK};font-size:16px;font-weight:600;line-height:24px;color:${COLORS.fg};"
				>
					Subtotal
				</td>
				<td
					align="right"
					style="padding:14px;font-family:${DISPLAY_STACK};font-size:20px;font-weight:600;line-height:24px;white-space:nowrap;color:${COLORS.fg};"
				>
					${subtotal}
				</td>
			</tr>
		</table>
	`;
}

function lineOfGroup({
	description,
	detail,
	amount,
	items
}: EmailLine): SafeHtml {
	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			style="border-top:1px solid ${COLORS.line};"
		>
			<tr>
				<td
					valign="top"
					style="padding:10px 16px 10px 0;font-family:${SANS_STACK};font-size:16px;line-height:22px;word-break:break-word;color:${COLORS.fg};"
				>
					${description}
					${detail && html`<div style="font-size:13px;line-height:18px;color:${COLORS.fgMuted};">${detail}</div>`}
				</td>
				<td
					align="right"
					valign="top"
					style="padding:10px 0;font-family:${SANS_STACK};font-size:16px;font-weight:500;line-height:22px;white-space:nowrap;color:${COLORS.fg};"
				>
					${amount}
				</td>
			</tr>
		</table>
		${items.length > 0 && itemsCard(items)}
	`;
}

function itemsCard(items: EmailItem[]): SafeHtml {
	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			bgcolor="${COLORS.tint}"
			style="margin:0 0 12px;background-color:${COLORS.tint};border-radius:12px;"
		>
			<tr>
				<td style="padding:14px;">
					<table
						role="presentation"
						width="100%"
						cellpadding="0"
						cellspacing="0"
						border="0"
					>
						${items.map(item)}
					</table>
				</td>
			</tr>
		</table>
	`;
}

function item({ date, description, amount }: EmailItem): SafeHtml {
	return html`
		<tr>
			<td
				width="58"
				valign="top"
				style="font-family:${SANS_STACK};font-size:13px;line-height:20px;white-space:nowrap;color:${COLORS.fgMuted};"
			>
				${date}
			</td>
			<td
				valign="top"
				style="padding:0 16px 0 0;font-family:${SANS_STACK};font-size:14px;line-height:20px;word-break:break-word;color:${COLORS.fgSecondary};"
			>
				${description}
			</td>
			<td
				align="right"
				valign="top"
				style="font-family:${SANS_STACK};font-size:14px;line-height:20px;white-space:nowrap;color:${COLORS.fgSecondary};"
			>
				${amount}
			</td>
		</tr>
	`;
}
