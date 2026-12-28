import { type ConnectedApp } from "../../../../core/models";

export interface DisconnectAppData {
	app: ConnectedApp;
}

export interface DisconnectAppResult {
	changed: boolean;
}
