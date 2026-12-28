export class GithubRequestError extends Error {
	constructor(reason: string) {
		super(`GitHub did not return the latest release: ${reason}`);
		this.name = GithubRequestError.name;
	}
}
