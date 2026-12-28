export function isNewerVersion(candidate: string, current: string): boolean {
	const [candidateMajor, candidateMinor] = candidate.split(".").map(Number);
	const [currentMajor, currentMinor] = current.split(".").map(Number);

	return candidateMajor === currentMajor
		? candidateMinor > currentMinor
		: candidateMajor > currentMajor;
}
