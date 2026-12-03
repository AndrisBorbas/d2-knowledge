import type { CompendiumDataset } from "../src/lib/compendium/model";
import {
	renderGlossaryIndex,
	renderGlossaryPage,
} from "../src/lib/glossary/markdown";
import {
	parseGlossaryRequest,
	resolveGroups,
	searchGlossary,
} from "../src/lib/glossary/search";
import {
	fetchAssetJson,
	markdownResponse,
	type PagesContext,
} from "../src/lib/site/pages-function";

// Cloudflare Pages Function for `/glossary.md`: the glossary as plain Markdown,
// for a reader that wants entries as text - an AI asked about a perk, mostly.
// `/glossary.md?q=<words>&g=<groups>` mirrors the page's own
// `/glossary?q=<words>&g=<groups>`.
//
// The glossary is far too large to answer whole (~340k tokens), so an answer is
// one page of the matching entries, and a request that names no search and no
// group gets the list of groups to ask for instead.
//
// Like `build.md.ts`, this is server code in a static site. Pages picks it up
// from this directory on its own.

const COMPENDIUM_ASSET_PATH = "/assets/data/compendium.min.json";

// Kept for as long as the isolate lives, so only the first request after a cold
// start pays to parse the compendium. A failed load is not kept.
let cachedDataset: Promise<CompendiumDataset> | null = null;

function getDataset(context: PagesContext) {
	cachedDataset ??= fetchAssetJson<CompendiumDataset>(
		context,
		COMPENDIUM_ASSET_PATH,
	).catch((error: unknown) => {
		cachedDataset = null;
		throw error;
	});
	return cachedDataset;
}

// The data only changes with a deploy, and a cached answer lives in the
// reader's cache, not ours, so an hour is the longest a stale one can outlive a
// refresh.
const ONE_HOUR_SECONDS = 3600;

export async function onRequestGet(context: PagesContext) {
	const url = new URL(context.request.url);
	const request = parseGlossaryRequest(url.searchParams);

	try {
		const dataset = await getDataset(context);

		const knownGroups = dataset.entries.flatMap((entry) => entry.groups);
		const { groups, unknown } = resolveGroups(
			request.requestedGroups,
			knownGroups,
		);

		// With nothing to search for and no group that exists, the only honest
		// answer is the list of what can be asked. That also covers a request
		// that named only misspelled groups, where paging through the whole
		// glossary would bury the mistake.
		const hasFilter = request.text !== "" || groups.length > 0;
		if (!hasFilter) {
			const index = renderGlossaryIndex(dataset.entries, url.origin, unknown);
			return markdownResponse(index, 200, ONE_HOUR_SECONDS);
		}

		const matches = searchGlossary(dataset.entries, request.text, groups);
		const body = renderGlossaryPage({
			request,
			groups,
			unknownGroups: unknown,
			matches,
			origin: url.origin,
		});
		return markdownResponse(body, 200, ONE_HOUR_SECONDS);
	} catch (error) {
		console.error("Glossary Markdown failed", error);
		return markdownResponse(
			"# Could not read the glossary\n\nThe site's data did not load. Try again in a moment.\n",
			500,
		);
	}
}
