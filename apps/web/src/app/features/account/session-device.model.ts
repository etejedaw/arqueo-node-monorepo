export interface SessionDevice {
	name: string;
	icon: string;
}

export interface DevicePattern {
	pattern: RegExp;
	name: string;
}

export interface SystemPattern extends DevicePattern {
	icon: string;
}
