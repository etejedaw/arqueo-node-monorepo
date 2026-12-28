export const UPDATE_CHECK_INTERVAL_MS = 86_400_000;

// matches the YAML between the "---" lines that open and close a release entry
export const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/;
