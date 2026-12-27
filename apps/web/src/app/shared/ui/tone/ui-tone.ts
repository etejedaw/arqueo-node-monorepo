export type UiTone = "brand" | "danger" | "warning" | "success";

export const UI_TONE_ICON_CLASS: Record<UiTone, string> = {
	brand: "bg-brand-subtle text-brand",
	danger: "bg-danger/10 text-danger",
	warning: "bg-warning-subtle text-warning",
	success: "bg-success/10 text-success"
};
