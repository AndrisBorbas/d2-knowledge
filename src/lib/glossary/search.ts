import type { AnnotatedEntry } from "@/lib/compendium/model";

// The query behind `/glossary.md`. The page's own search is fuzzy (Fuse), which
// builds an index of the whole glossary and takes ~100 ms per search - fine in
// a browser tab, too much CPU for a Pages Function on every request. This is a
// plain word match instead: cheap, and predictable for a reader that cannot
// look at a result list and judge what it meant.

// The whole glossary renders to ~1.4 MB (~340k tokens), about 0.7 KB per entry
// on average. Measured on the 2026-12 snapshot, 25 entries come to ~18 KB
// (worst case ~44 KB) and 50 to ~37 KB (worst case ~81 KB), which is as much as
// a reader that truncates long fetches can be trusted to take in.
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 50;

export type GlossaryRequest = {
	// The words to look for, as typed. Empty when there is no search.
	text: string;
	// Groups the request named, which an entry must all belong to.
	requestedGroups: string[];
	offset: number;
	limit: number;
};

function parseWholeNumber(value: string | null, fallback: number) {
	if (value === null) return fallback;

	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/**
 * Reads `q`, `g`, `offset` and `limit` the way the page reads `q` and `g`, so
 * the Markdown address of a filtered page is the page address plus `.md`.
 * `g` takes a comma separated list or repeats.
 */
export function parseGlossaryRequest(params: URLSearchParams): GlossaryRequest {
	const requestedGroups = params
		.getAll("g")
		.flatMap((value) => value.split(","))
		.map((group) => group.trim())
		.filter((group) => group.length > 0);

	const requestedLimit = parseWholeNumber(
		params.get("limit"),
		DEFAULT_PAGE_SIZE,
	);

	return {
		text: params.get("q")?.trim() ?? "",
		requestedGroups,
		offset: parseWholeNumber(params.get("offset"), 0),
		// A limit of 0 is as useless as none, so it falls back with the rest.
		limit: Math.min(requestedLimit || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
	};
}

export type ResolvedGroups = {
	// Canonical group names, spelled as the dataset spells them.
	groups: string[];
	// Names that match no group in the dataset.
	unknown: string[];
};

/**
 * Matches requested group names against the dataset's, ignoring case, so
 * `g=weapon perks` works where the page would need `Weapon Perks`.
 */
export function resolveGroups(
	requestedGroups: string[],
	knownGroups: Iterable<string>,
): ResolvedGroups {
	const knownByLowerCase = new Map<string, string>();
	for (const group of knownGroups) {
		knownByLowerCase.set(group.toLowerCase(), group);
	}

	const groups: string[] = [];
	const unknown: string[] = [];

	for (const requested of requestedGroups) {
		const known = knownByLowerCase.get(requested.toLowerCase());
		if (!known) {
			unknown.push(requested);
		} else if (!groups.includes(known)) {
			groups.push(known);
		}
	}

	return { groups, unknown };
}

// Where a match ranks, best first.
const MATCH_RANK = {
	exactTitle: 0,
	titleStartsWith: 1,
	titleContains: 2,
	titleHasEveryWord: 3,
	textHasEveryWord: 4,
} as const;

function buildSearchableText(entry: AnnotatedEntry) {
	return [
		entry.title,
		entry.secondaryName,
		entry.description,
		entry.officialDescription,
		entry.extraInfo,
		...(entry.alternateDescriptions ?? []).map((alternate) => alternate.text),
	]
		.filter(Boolean)
		.join("\n")
		.toLowerCase();
}

// Null when the entry does not match every word.
function rankEntry(
	entry: AnnotatedEntry,
	query: string,
	words: string[],
): number | null {
	const title = entry.title.toLowerCase();

	if (title === query) return MATCH_RANK.exactTitle;
	if (title.startsWith(query)) return MATCH_RANK.titleStartsWith;
	if (title.includes(query)) return MATCH_RANK.titleContains;
	if (words.every((word) => title.includes(word))) {
		return MATCH_RANK.titleHasEveryWord;
	}

	const text = buildSearchableText(entry);
	if (words.every((word) => text.includes(word))) {
		return MATCH_RANK.textHasEveryWord;
	}

	return null;
}

/**
 * The entries in every one of `groups` that match every word of `text`, best
 * match first: a title that is the query, then one that starts with it, then
 * one that contains it, then the rest in dataset order. Without `text`, every
 * entry in the groups in dataset order.
 */
export function searchGlossary(
	entries: AnnotatedEntry[],
	text: string,
	groups: string[],
): AnnotatedEntry[] {
	const inGroups = entries.filter((entry) =>
		groups.every((group) => entry.groups.includes(group)),
	);

	const query = text.trim().toLowerCase();
	if (query.length === 0) return inGroups;

	const words = query.split(/\s+/);
	const ranked: { entry: AnnotatedEntry; rank: number }[] = [];

	for (const entry of inGroups) {
		const rank = rankEntry(entry, query, words);
		if (rank !== null) ranked.push({ entry, rank });
	}

	// Array.sort is stable, so equal ranks keep the dataset's order.
	ranked.sort((left, right) => left.rank - right.rank);
	return ranked.map(({ entry }) => entry);
}
