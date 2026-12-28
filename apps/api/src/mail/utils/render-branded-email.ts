import { html, SafeHtml } from "@nestjs/mail";

import {
	EMAIL_COLORS as COLORS,
	EMAIL_DISPLAY_STACK as DISPLAY_STACK,
	EMAIL_SANS_STACK as SANS_STACK
} from "../../common/email-theme/email-theme";
import type { BrandedEmail } from "../interfaces/branded-email.interface";
import type { EmailContent } from "../interfaces/email-content.interface";

export function renderBrandedEmail(email: BrandedEmail): EmailContent {
	return {
		subject: email.subject,
		text: renderText(email),
		html: renderHtml(email)
	};
}

function renderText(email: BrandedEmail): string {
	return [
		email.heading,
		"",
		...email.paragraphs.flatMap(text => [text, ""]),
		`${email.action.label}: ${email.action.url}`,
		"",
		...email.notes.map(text => `- ${text}`),
		"",
		email.footnote
	].join("\n");
}

function renderHtml(email: BrandedEmail): SafeHtml {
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
					@media (max-width: 600px) {
						.card-body {
							padding: 28px 22px !important;
						}
						.heading {
							font-size: 24px !important;
							line-height: 30px !important;
						}
					}
				</style>
			</head>
			<body style="margin:0;padding:0;background-color:${COLORS.canvas};">
				<div
					style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;"
				>
					${email.preheader}
				</div>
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
						<td align="center" style="padding:40px 16px;">
							<table
								role="presentation"
								width="100%"
								cellpadding="0"
								cellspacing="0"
								border="0"
								style="max-width:560px;"
							>
								<tr>
									<td
										style="padding:0 8px 24px;font-family:${DISPLAY_STACK};font-size:20px;font-weight:600;letter-spacing:-0.02em;color:${COLORS.fg};"
									>
										Arqueo
									</td>
								</tr>
								<tr>
									<td
										bgcolor="${COLORS.surface}"
										style="background-color:${COLORS.surface};border:1px solid ${COLORS.line};border-radius:12px;"
									>
										<div
											class="card-body"
											style="padding:36px 36px 32px;"
										>
											<p
												style="margin:0;font-family:${SANS_STACK};font-size:13px;font-weight:500;line-height:20px;color:${COLORS.fgMuted};"
											>
												${email.eyebrow}
											</p>
											<h1
												class="heading"
												style="margin:8px 0 18px;font-family:${DISPLAY_STACK};font-size:30px;font-weight:600;line-height:36px;letter-spacing:-0.02em;color:${COLORS.fg};"
											>
												${email.heading}
											</h1>
											${email.paragraphs.map(paragraph)}
											${actionButton(email.action)}
											${noteList(email.notes)}
											${fallbackLink(email.action.url)}
										</div>
									</td>
								</tr>
								<tr>
									<td
										style="padding:24px 8px 0;font-family:${SANS_STACK};font-size:12px;line-height:18px;color:${COLORS.fgMuted};"
									>
										${email.footnote}
									</td>
								</tr>
							</table>
						</td>
					</tr>
				</table>
			</body>
		</html>`;
}

function paragraph(text: string): SafeHtml {
	return html`<p
		style="margin:0 0 14px;font-family:${SANS_STACK};font-size:15px;line-height:24px;color:${COLORS.fgSecondary};"
	>
		${text}
	</p>`;
}

function actionButton({ label, url }: BrandedEmail["action"]): SafeHtml {
	return html`
		<table
			role="presentation"
			cellpadding="0"
			cellspacing="0"
			border="0"
			style="margin:28px 0 8px;"
		>
			<tr>
				<td
					align="center"
					bgcolor="${COLORS.primary}"
					style="border-radius:8px;background-color:${COLORS.primary};"
				>
					<a
						href="${url}"
						target="_blank"
						style="display:inline-block;padding:14px 26px;font-family:${SANS_STACK};font-size:15px;font-weight:600;line-height:20px;color:${COLORS.onPrimary};text-decoration:none;border-radius:8px;"
						>${label}</a
					>
				</td>
			</tr>
		</table>
	`;
}

function noteList(notes: string[]): SafeHtml {
	return html`
		<table
			role="presentation"
			width="100%"
			cellpadding="0"
			cellspacing="0"
			border="0"
			style="margin-top:20px;border-top:1px solid ${COLORS.line};"
		>
			<tr>
				<td
					colspan="2"
					style="height:16px;line-height:16px;font-size:0;"
				>
					&nbsp;
				</td>
			</tr>
			${notes.map(note)}
		</table>
	`;
}

function note(text: string): SafeHtml {
	return html`
		<tr>
			<td
				width="18"
				valign="top"
				style="padding:0 0 8px;font-family:${SANS_STACK};font-size:13px;line-height:20px;color:${COLORS.fgMuted};"
			>
				&bull;
			</td>
			<td
				style="padding:0 0 8px;font-family:${SANS_STACK};font-size:13px;line-height:20px;color:${COLORS.fgSecondary};"
			>
				${text}
			</td>
		</tr>
	`;
}

function fallbackLink(url: string): SafeHtml {
	return html`
		<p
			style="margin:20px 0 0;font-family:${SANS_STACK};font-size:12px;line-height:18px;color:${COLORS.fgMuted};"
		>
			¿No funciona el botón? Pega este enlace en tu navegador:
		</p>
		<p
			style="margin:6px 0 0;font-family:${SANS_STACK};font-size:12px;line-height:18px;word-break:break-all;"
		>
			<a
				href="${url}"
				target="_blank"
				style="color:${COLORS.brand};text-decoration:underline;"
				>${url}</a
			>
		</p>
	`;
}
