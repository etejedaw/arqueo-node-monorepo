export function passesRestToAnother(
	debtorId: string | null,
	restOwnerId: string | null
): boolean {
	return Boolean(restOwnerId) && restOwnerId !== debtorId;
}
