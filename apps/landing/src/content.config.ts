import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

const releases = defineCollection({
	loader: glob({ pattern: "**/*.md", base: "./src/content/releases" }),
	schema: z.object({
		date: z
			.union([z.string(), z.date()])
			.transform(value =>
				value instanceof Date ? value.toISOString().slice(0, 10) : value
			),
		order: z.number(),
		version: z
			.string()
			.regex(/^\d+\.\d+\.0$/)
			.optional(),
		tag: z.string(),
		title: z.string(),
		icon: z.string(),
		pitch: z.string(),
		highlights: z.array(z.string()).min(1)
	})
});

export const collections = { releases };
