export type SectionMove = "moveUp" | "moveDown";

export type SectionCardAction = "edit" | "delete";

export type SectionMoveControl = "handle" | "menu";

export interface SectionMoveRequest {
	move: SectionMove;
	control: SectionMoveControl;
}
