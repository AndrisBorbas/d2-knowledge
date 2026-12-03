import { categorizeGroups } from "@/lib/compendium/groups";
import type { AnnotatedEntry } from "@/lib/compendium/model";
import { describeEntry } from "@/lib/compendium/plain-text";

import {
	DEFAULT_PAGE_SIZE,
	type GlossaryRequest,
	MAX_PAGE_SIZE,
} from "./search";

// The glossary as plain Markdown, for a reader that wants entries as text -
// which mostly means an AI asked about a perk. The whole glossary is ~1.4 MB of
// text (~340k tokens), so an answer is always a filtered, numbered page of it,
// never the lot.

const GLOSSARY_PATH = "/glossary.md";

function describeUnknownGroups(unknownGroups: string[], origin: string) {
	return `Not a group, so ignored: ${unknownGroups.join(", ")}. [The list of groups](${origin}${GLOSSARY_PATH}) names every one.`;
}

// What a request with no search and no group gets: how to ask, and what there
// is to ask about.
export function renderGlossaryIndex(
	entries: AnnotatedEntry[],
	origin: string,
	unknownGroups: string[] = [],
) {
	const entryCountByGroup = new Map<string, number>();
	for (const entry of entries) {
		for (const group of entry.groups) {
			entryCountByGroup.set(group, (entryCountByGroup.get(group) ?? 0) + 1);
		}
	}

	const categories = categorizeGroups([...entryCountByGroup.keys()]);
	const categorySections = categories.map((category) => {
		const groupLines = category.groups.map(
			(group) => `- ${group} (${String(entryCountByGroup.get(group))})`,
		);
		return [`### ${category.label}`, ...groupLines].join("\n");
	});

	const unknownGroupsNote =
		unknownGroups.length > 0
			? [describeUnknownGroups(unknownGroups, origin)]
			: [];

	const intro = [
		"# Owl Sector glossary",
		...unknownGroupsNote,
		`${entries.length.toLocaleString("en-US")} Destiny 2 perks, verbs, mods and set bonuses, with the community's hidden numbers spliced into the in-game text.`,
		"The glossary is too large to read at once. Ask for the entries you want:",
		[
			`    ${origin}${GLOSSARY_PATH}?q=<words>`,
			`    ${origin}${GLOSSARY_PATH}?g=<group>,<group>`,
			`    ${origin}${GLOSSARY_PATH}?q=<words>&g=<group>`,
		].join("\n"),
		[
			"- `q`: words to look for. An entry must contain every word, in its name or its text. Names that match come first.",
			"- `g`: groups from the list below, comma separated. An entry must be in every one. Case does not matter.",
			`- \`limit\` and \`offset\`: an answer holds ${String(DEFAULT_PAGE_SIZE)} entries by default and ${String(MAX_PAGE_SIZE)} at most. The end of each answer links to the next page.`,
		].join("\n"),
	];

	return `${[...intro, "## Groups", ...categorySections].join("\n\n")}\n`;
}

// "reload speed" in Weapon Perks + Exotic
function describeFilters(request: GlossaryRequest, groups: string[]) {
	const groupNames = groups.join(" + ");
	if (!request.text) return groupNames;
	if (groups.length === 0) return `"${request.text}"`;

	return `"${request.text}" in ${groupNames}`;
}

function renderEntry(entry: AnnotatedEntry) {
	const lines = [`## ${entry.title}`, `Groups: ${entry.groups.join(", ")}`];
	const descriptions = describeEntry(entry);

	if (descriptions.length > 0) {
		lines.push(...descriptions);
	}
	return lines.join("\n\n");
}

function buildPageAddress(
	origin: string,
	request: GlossaryRequest,
	groups: string[],
	offset: number,
) {
	const params = new URLSearchParams();
	if (request.text) params.set("q", request.text);
	if (groups.length > 0) params.set("g", groups.join(","));
	if (request.limit !== DEFAULT_PAGE_SIZE) {
		params.set("limit", String(request.limit));
	}
	if (offset > 0) params.set("offset", String(offset));

	return `${origin}${GLOSSARY_PATH}?${params.toString()}`;
}

type GlossaryPage = {
	request: GlossaryRequest;
	// The request's groups as the dataset spells them, without the unknown ones.
	groups: string[];
	unknownGroups: string[];
	// Every entry that matches, best first, of which the request asks for one page.
	matches: AnnotatedEntry[];
	origin: string;
};

export function renderGlossaryPage(page: GlossaryPage) {
	const { request, groups, unknownGroups, matches, origin } = page;
	const pageEntries = matches.slice(
		request.offset,
		request.offset + request.limit,
	);

	const parts = [`# Glossary: ${describeFilters(request, groups)}`];

	if (unknownGroups.length > 0) {
		parts.push(describeUnknownGroups(unknownGroups, origin));
	}

	if (pageEntries.length === 0) {
		const reason =
			matches.length === 0
				? "No entries match."
				: `Offset ${String(request.offset)} is past the end: ${String(matches.length)} entries match.`;
		parts.push(reason);
		return `${parts.join("\n\n")}\n`;
	}

	const firstNumber = request.offset + 1;
	const lastNumber = request.offset + pageEntries.length;
	const total = matches.length;
	const range = `Entries ${String(firstNumber)} to ${String(lastNumber)} of ${String(total)}.`;
	parts.push(range, ...pageEntries.map(renderEntry));

	if (lastNumber < total) {
		const nextAddress = buildPageAddress(origin, request, groups, lastNumber);
		parts.push(`${range} Next page: ${nextAddress}`);
	}

	return `${parts.join("\n\n")}\n`;
}
